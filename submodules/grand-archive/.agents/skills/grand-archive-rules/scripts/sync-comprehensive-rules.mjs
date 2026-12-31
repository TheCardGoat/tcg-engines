#!/usr/bin/env node
/** Collect a consistent publisher batch before updating any reference. */
import { mkdir, readFile, writeFile, rename, rm } from "node:fs/promises";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const site = "https://rules.gatcg.com";
const source = site + "/~gitbook/site-index";
const script = fileURLToPath(import.meta.url);
const referenceDirectory = resolve(
  dirname(script),
  "../references/grand-archive-comprehensive-rules",
);
const stateChecks =
  "game-mechanics/game-mechanics-miscellaneous-topics/state-based-checks-and-effects.md";
const resolution = "game-mechanics/game-mechanics-playing-cards/playing-cards-resolution.md";

export function pageFiles(index) {
  if (!Array.isArray(index?.pages) || !index.pages.length)
    throw new Error("Empty official rules index");
  const pages = new Map();
  for (const { pathname } of index.pages) {
    if (typeof pathname !== "string" || (pathname !== "/" && !/^(?:\/[a-z0-9-]+)+$/.test(pathname)))
      throw new Error("Invalid official rule path " + pathname);
    const name = pathname === "/" ? "changelog.md" : pathname.slice(1) + ".md";
    if (pages.has(name)) throw new Error("Duplicate official rule path " + name);
    pages.set(name, pathname);
  }
  for (const file of ["changelog.md", "table-of-contents.md", stateChecks, resolution])
    if (!pages.has(file)) throw new Error("Incomplete rules index missing " + file);
  return pages;
}

export function checkTargets(documents) {
  // GitBook served incompatible versions of these pages on 16 December.
  // The publisher's correction applies to each required target. An "up to"
  // target remains optional. Reject the obsolete combination before writing.
  const state = documents.get(stateChecks);
  const rule = documents.get(resolution);
  if (!state || !rule) throw new Error("Missing resolution or state-based checks");
  const stale =
    /\bif all (?:of the )?(?:necessary\/)?required targets\b[^.\n]*(?:illegal|invalid|insufficient)/i;
  const current =
    /\bif any of the (?:necessary\/)?required targets\b[^.\n]*(?:illegal|invalid|insufficient)/i;
  const announced = /invalidating any of the required targets/i.test(
    documents.get("changelog.md") ?? "",
  );
  if (
    (announced || current.test(rule) || current.test(state)) &&
    (stale.test(state) || stale.test(rule))
  )
    throw new Error(
      "Conflicting required target rules. Compare both pages with the official changelog.",
    );
}

async function download(url, request, accept) {
  const response = await request(url, { headers: { accept }, signal: AbortSignal.timeout(45000) });
  if (!response.ok) throw new Error(url + " HTTP " + response.status);
  return response;
}
async function fetchPage(pathname, request) {
  const response = await download(site + pathname + ".md", request, "text/markdown");
  const markdown = (await response.text()).replace(
    /^> For the complete documentation index,[^\n]*\n\n/,
    "",
  );
  if (!markdown.startsWith("# ") || !markdown.trim().includes("\n"))
    throw new Error(pathname + ".md did not return a Markdown document");
  const provenance = [
    "---",
    "official_source:",
    '  publisher: "Weebs of the Shore"',
    `  url: ${JSON.stringify(new URL(pathname, site).toString())}`,
    '  relation: "current_index"',
    "---",
    "",
  ].join("\n");
  return provenance + markdown.trimEnd() + "\n";
}

async function previous(path) {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

export async function sync(directory = referenceDirectory, request = fetch) {
  const index = await (await download(source, request, "application/json")).json();
  const pages = pageFiles(index);
  const manifest = join(directory, "current-pages.json");
  const before = await previous(manifest);
  if (before) {
    const removed = JSON.parse(before).files.filter((file) => !pages.has(file));
    if (removed.length)
      throw new Error(
        "Review withdrawn or renamed page entries in current-pages.json first: " +
          removed.join(", "),
      );
  }
  const files = [...pages.keys()].sort();
  const pending = new Map();
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(8, files.length) }, async () => {
      while (cursor < files.length) {
        const key = files[cursor++];
        pending.set(key, await fetchPage(pages.get(key), request));
      }
    }),
  );
  checkTargets(pending);
  pending.set("current-pages.json", JSON.stringify({ source, files }, null, 2) + "\n");
  const writes = [];
  for (const [name, body] of pending) {
    const file = join(directory, name);
    if ((await previous(file)) !== body)
      writes.push({ file, body, temp: file + "." + randomUUID() + ".tmp" });
  }
  try {
    for (const { file, body, temp } of writes) {
      await mkdir(dirname(file), { recursive: true });
      await writeFile(temp, body, { flag: "wx" });
    }
    for (const { file, temp } of writes) await rename(temp, file);
  } finally {
    await Promise.all(writes.map(({ temp }) => rm(temp, { force: true })));
  }
  return { pages: files.length, changed: writes.length };
}

if (process.argv[1] && resolve(process.argv[1]) === script) {
  const { pages, changed } = await sync();
  console.log(`Synced ${pages} Grand Archive rules pages, updated ${changed} files.`);
}
