import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { assertGeneratedDeckIsStrictlyLegal } from "./legal-decks.ts";
import { runGauntlet, type GauntletOptions } from "./meta-deck-eval.ts";
import { pairedDifference, summarizeCells } from "./meta-deck-search.ts";

const { values } = parseArgs({
  options: { input: { type: "string" }, out: { type: "string" } },
});
if (!values.input || !values.out) throw new Error("--input and --out are required");

const options: GauntletOptions = JSON.parse(readFileSync(values.input, "utf8"));
const { candidates, rivals, pilot, seed } = options;
if (
  !candidates.length ||
  !rivals.length ||
  !seed ||
  !["greedy", "tactical-lite", "tactical"].includes(pilot)
) {
  throw new Error("The manifest needs candidates, rivals, a seed, and a valid pilot");
}
for (const group of [candidates, rivals]) {
  if (new Set(group.map((deck) => deck.id)).size !== group.length) {
    throw new Error("Deck IDs must be distinct within each group");
  }
  for (const deck of group) assertGeneratedDeckIsStrictlyLegal(deck);
}
const cells = await runGauntlet(options);
const results = candidates.map((deck) => cells.filter((cell) => cell.candidate === deck.id));
const ranks = candidates
  .map((deck, i) => ({ id: deck.id, ...summarizeCells(results[i]!) }))
  .sort((a, b) => b.score - a.score || b.worst - a.worst || a.id.localeCompare(b.id));
// The first deck in the manifest is the preselected challenger.
const comparisons = candidates.slice(1).map((deck, i) => ({
  baseline: deck.id,
  ...pairedDifference(results[0]!, results[i + 1]!, seed),
}));
writeFileSync(values.out, JSON.stringify({ options, ranks, comparisons, cells }, null, 2) + "\n", {
  flag: "wx",
});
console.log(JSON.stringify({ ranks, comparisons }));
