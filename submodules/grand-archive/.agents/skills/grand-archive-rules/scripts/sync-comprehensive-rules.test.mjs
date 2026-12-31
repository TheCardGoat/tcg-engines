import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pageFiles, sync } from "./sync-comprehensive-rules.mjs";

const state = "/game-mechanics/game-mechanics-miscellaneous-topics/state-based-checks-and-effects";
const resolution = "/game-mechanics/game-mechanics-playing-cards/playing-cards-resolution";
const pages = ["/", "/table-of-contents", state, resolution].map((pathname) => ({ pathname }));
const current = "If any of the required targets are illegal, cancel the effect.";
const stale = "If all required targets are illegal, cancel the effect.";

function request(extra = {}) {
  return async (url) => {
    const path = new URL(url).pathname;
    if (path === "/~gitbook/site-index") return Response.json({ pages });
    const body = Object.hasOwn(extra, path)
      ? extra[path]
      : path.includes("playing-cards") || path.includes("state-based")
        ? current
        : "Summary";
    return body === null
      ? new Response("", { status: 503 })
      : new Response("# Test\n\n" + body + "\n");
  };
}

test("rejects duplicated, unsafe and truncated page indexes", () => {
  for (const bad of ["/", "/../escape", "/this//file", "/.md", "//other.test/file", "/changelog"]) {
    assert.throws(() => pageFiles({ pages: [...pages, { pathname: bad }] }));
  }
  assert.throws(() => pageFiles({ pages: pages.slice(1) }), /Incomplete/);
});

test("validates the whole batch and does not let stale pages roll back the target correction", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "ga-rules-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  assert.deepEqual(await sync(dir, request()), { pages: 4, changed: 5 });
  assert.deepEqual(await sync(dir, request()), { pages: 4, changed: 0 });
  const first = await readFile(join(dir, "changelog.md"), "utf8");
  const changed = { "/.md": "Changed summary" };
  await assert.rejects(sync(dir, request({ ...changed, [state + ".md"]: stale })), /Conflicting/);
  await assert.rejects(
    sync(
      dir,
      request({
        "/.md": "Invalidating any of the required targets",
        [state + ".md"]: stale,
        [resolution + ".md"]: stale,
      }),
    ),
    /Conflicting/,
  );
  await assert.rejects(sync(dir, request({ ...changed, [resolution + ".md"]: null })), /HTTP 503/);
  assert.equal(await readFile(join(dir, "changelog.md"), "utf8"), first);
  await writeFile(join(dir, "current-pages.json"), JSON.stringify({ files: ["another.md"] }));
  await assert.rejects(sync(dir, request(changed)), /another\.md/);
  assert.equal(await readFile(join(dir, "changelog.md"), "utf8"), first);
});
