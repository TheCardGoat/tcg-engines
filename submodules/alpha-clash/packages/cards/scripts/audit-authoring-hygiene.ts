/**
 * Authoring-hygiene audit over the hand-authored card modules
 * (`src/cards/**`, excluding the generated barrel and preview fixtures).
 *
 * Enforces the FAB-style rules/presentation boundary:
 * - no printing metadata in the rules plane (rarity, set data, collector
 *   numbers, product ids, image urls);
 * - no value erasure: `as any`, `as unknown as`, or non-null assertions;
 * - the only generated import an authored module may have is its own
 *   printed-record identity.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { authoringIssues } from "./authoring-hygiene.ts";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const cardsRoot = path.resolve(scriptDir, "../src/cards");

async function authoredModulePaths(): Promise<string[]> {
  const paths: string[] = [];
  const categoryDirs = (await fs.readdir(cardsRoot, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  for (const dir of categoryDirs) {
    const files = await fs.readdir(path.join(cardsRoot, dir));
    for (const file of files) {
      if (file === "index.ts" || file === "preview-set.ts" || file.endsWith(".test.ts")) continue;
      if (file.endsWith(".ts")) paths.push(path.join(cardsRoot, dir, file));
    }
  }
  return paths;
}

let issues = 0;
for (const filePath of await authoredModulePaths()) {
  const relative = path.relative(scriptDir, filePath);
  const source = await fs.readFile(filePath, "utf8");
  for (const finding of authoringIssues(source, relative)) {
    console.error(`${relative}:${finding.line}: ${finding.message}`);
    issues++;
  }
}

if (issues > 0) {
  console.error(`\nAuthoring-hygiene audit failed with ${issues} issue(s).`);
  process.exit(1);
}
console.log("Authoring-hygiene audit passed.");
