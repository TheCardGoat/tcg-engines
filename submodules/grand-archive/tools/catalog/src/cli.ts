import path from "node:path";
import { fileURLToPath } from "node:url";
import { readReleaseInputs, applyIndexErrata } from "./releases.ts";
import { readAndNormalizeGrandArchiveSnapshot, writeGrandArchiveCatalog } from "./index.ts";

function option(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}
const command = process.argv[2];
if (command !== "generate" && command !== "verify")
  throw new Error("Usage: generate|verify [--input <raw-snapshot>] [--out <directory>]");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const input = option("input");
async function releasedCatalog() {
  const { base, candidate } = await readReleaseInputs(root);
  return applyIndexErrata(base, candidate);
}
const catalog = input
  ? await readAndNormalizeGrandArchiveSnapshot(path.resolve(root, input))
  : await releasedCatalog();
if (command === "generate") {
  await writeGrandArchiveCatalog(
    catalog,
    path.resolve(root, option("out") ?? "packages/cards/src/generated"),
  );
}
console.log(`Verified ${catalog.cards.length} Grand Archive cards.`);
