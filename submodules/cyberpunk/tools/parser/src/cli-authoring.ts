import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { prepareAuthoring } from "./authoring.ts";
import { loadGeneratedCards } from "./load-generated.ts";

const [flag, out, ...slugs] = process.argv.slice(2);
if (flag !== "--out" || !out || !slugs.length || new Set(slugs).size !== slugs.length) {
  throw new Error("Usage: pnpm run prepare:cards --out <new directory> <slug> ...");
}
const source = resolve(import.meta.dirname, "../../../packages/cards/src/generated.ts");
const pool = await loadGeneratedCards(source);
const candidates = slugs.map((slug) => {
  const matches = pool.filter((card) => card.slug === slug);
  if (matches.length !== 1) throw new Error("Expected one catalog entry for " + slug);
  return prepareAuthoring(matches[0]!);
});
// Refuse to overwrite any existing folder, including the authored cards package.
const output = resolve(out);
await mkdir(output);
for (const { slug, directory, card, locale } of candidates) {
  const folder = resolve(output, directory);
  await mkdir(folder, { recursive: true });
  await writeFile(resolve(folder, slug + ".ts"), card, { flag: "wx" });
  await writeFile(resolve(folder, slug + ".i18n.ts"), locale, { flag: "wx" });
}
const records = candidates.map(({ slug, directory, symbol, metadata }) => ({
  slug,
  directory,
  symbol,
  metadata,
}));
await writeFile(resolve(output, "registry.json"), JSON.stringify(records, null, 2) + "\n", {
  flag: "wx",
});
execFileSync("vp", ["fmt", output], { stdio: "inherit" });
console.log("Prepared " + candidates.length + " candidates for source review in " + output);
