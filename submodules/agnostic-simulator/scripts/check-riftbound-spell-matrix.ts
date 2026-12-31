import { spellInventory } from "./spell-inventory.ts";
import { readFileSync } from "node:fs";
import {
  canonicalCards,
  gameplayCards,
} from "../../riftbound/packages/cards/src/gameplay/index.ts";
import { ACTION_PRESENTATIONS } from "../packages/simulator-presentation/src/action-recipes.ts";

// Inventory coverage only: does not certify runtime effects, timing, or official rules.
const matrix = readFileSync(
  process.argv[2] ?? new URL("../docs/riftbound-spells/spell-card-matrix.md", import.meta.url),
  "utf8",
);
const section = matrix.split("## Card plans")[1]?.split("## Confirmed catalog type exclusions")[0];
if (!section) throw new Error("Missing card-plan section");
const inventory = spellInventory(gameplayCards, canonicalCards);
const spells = new Map(
  gameplayCards.filter((card) => inventory.ids.has(card.id)).map((card) => [card.id, card]),
);
const recipes = new Set(
  Object.values(ACTION_PRESENTATIONS).map((entry) => entry.recipe.toUpperCase()),
);
const seen = new Set<string>();
const errors: string[] = [...inventory.errors];
for (const row of section.split("\n").filter((line) => line.startsWith("| ["))) {
  const id = row.split("|")[1]?.match(/`([^`]+)`/)?.[1];
  if (!id) {
    errors.push(`Missing canonical ID: ${row}`);
    continue;
  }
  if (seen.has(id)) errors.push(`Duplicate: ${id}`);
  seen.add(id);
  if (!spells.has(id)) errors.push(`Not a canonical gameplay spell: ${id}`);
  const family = row.split("|")[3] ?? "";
  const tokens = family.match(/\b[A-Z]+\b/g) ?? [];
  if (!tokens.length || tokens.some((token) => !recipes.has(token)))
    errors.push(`Unknown base recipe for ${id}: ${family}`);
}
for (const [id, card] of spells) if (!seen.has(id)) errors.push(`Missing: ${id} ${card.name}`);
const signatureCount = [...spells.values()].filter((card) => card.signature).length;
const summary = matrix.match(/\*\*(\d+) spells \((\d+) regular and (\d+) signature\)\*\*/);
if (
  !summary ||
  Number(summary[1]) !== spells.size ||
  Number(summary[2]) !== spells.size - signatureCount ||
  Number(summary[3]) !== signatureCount
) {
  errors.push("Printed total/regular/signature counts do not match the gameplay inventory");
}
const setCounts = new Map<string, number>();
for (const id of spells.keys()) {
  const set = id.split("-")[0]!.toUpperCase();
  setCounts.set(set, (setCounts.get(set) ?? 0) + 1);
}
const documentedSets = new Set<string>();
for (const row of matrix.split("## Universal card modifiers")[0]!.split("\n")) {
  const match = row.match(/^\| ([A-Z]+) — [^|]+\| (\d+) \|/);
  if (!match) continue;
  const [, set, count] = match;
  if (documentedSets.has(set!)) errors.push(`Duplicate set summary: ${set}`);
  documentedSets.add(set!);
  if (setCounts.get(set!) !== Number(count)) errors.push(`Incorrect spell count for set: ${set}`);
}
for (const set of setCounts.keys()) {
  if (!documentedSets.has(set)) errors.push(`Missing set summary: ${set}`);
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  const counts = new Map<string, number>();
  for (const id of seen) {
    const set = id.split("-")[0]!;
    counts.set(set, (counts.get(set) ?? 0) + 1);
  }
  console.log(
    `Covered ${seen.size} canonical gameplay spells; no missing/extra/duplicate rows; all recipes are shared.`,
  );
  console.log(Object.fromEntries(counts));
}
