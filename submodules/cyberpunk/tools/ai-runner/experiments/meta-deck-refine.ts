/**
 * Follow-up to the first search: screen anti-RRY packages, then select
 * and confirm against all three frozen opponents.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { assertGeneratedDeckIsStrictlyLegal } from "../src/legal-decks.ts";
import { runGauntlet, type Candidate, type Cell, type Pilot } from "../src/meta-deck-eval.ts";
import { deckKey, pairedDifference, summarizeCells } from "../src/meta-deck-search.ts";

const { values } = parseArgs({
  options: {
    input: { type: "string" },
    out: { type: "string" },
    workers: { type: "string", default: "12" },
  },
});
if (!values.input || !values.out) throw new Error("--input and --out are required");
const workers = Number(values.workers);
if (!Number.isSafeInteger(workers) || workers < 1) throw new Error("Invalid worker count");

const v1: {
  rivals: [Candidate, Candidate, Candidate];
  decks: Candidate[];
  selected: Candidate;
  control: Candidate;
} = JSON.parse(readFileSync(values.input, "utf8"));
if (v1.selected.id !== "brew-e3ab59006c95" || v1.control.id !== "authored-ryb-low-cost-tempo") {
  throw new Error("This experiment requires the initial meta-nov12-v1 search result");
}
const lookup = (id: string): Candidate => {
  const deck = v1.decks.find((d) => d.id === id);
  if (!deck) throw new Error(`Missing deck: ${id}`);
  return deck;
};
const [rry, , rrg] = v1.rivals;
const rr2 = lookup("authored-rry-llorona-steel-dragon");
const johnny = lookup("authored-johnny-fight-ready-steal");
const red = v1.selected;
const blue = v1.control;
const originals = [
  rry,
  rr2,
  johnny,
  red,
  blue,
  rrg,
  lookup("authored-cyberpsychosis-deadman-burst-insurance"),
];
const generated: Candidate[] = [];
function variant(
  parent: Candidate,
  id: string,
  swaps: [out: string, into: string, copies: number][],
  legend?: [out: string, into: string],
) {
  const deck = {
    ...parent,
    id,
    title: id,
    mainDeck: [...parent.mainDeck],
    legends: [...parent.legends],
  };
  for (const [out, into, n] of swaps)
    for (let i = 0; i < n; i++) {
      const index = deck.mainDeck.indexOf(out);
      if (index < 0) throw Error(out);
      deck.mainDeck[index] = into;
    }
  if (legend) deck.legends[deck.legends.indexOf(legend[0])] = legend[1];
  deck.mainDeck.sort();
  deck.legends.sort();
  deck.coveredSlugs = [...new Set(deck.mainDeck)];
  assertGeneratedDeckIsStrictlyLegal(deck);
  generated.push(deck);
}
variant(red, "ryg-det", [["afterparty-at-lizzie-s", "detonate", 3]]);
variant(red, "ryg-edge", [["corporate-surveillance", "over-the-edge", 3]]);
variant(red, "ryg-meredith", [["gilded-maton", "meredith-stout-stone-cold-corpo", 3]]);
variant(red, "ryg-memory", [["corporate-surveillance", "memory-relapse", 3]]);
variant(red, "ryg-guard", [
  ["gilded-maton", "meredith-stout-stone-cold-corpo", 3],
  ["afterparty-at-lizzie-s", "detonate", 3],
]);
variant(red, "ryg-llorona", [["gilded-maton", "la-llorona-ghost-of-the-past", 3]]);
variant(
  red,
  "ryg-river",
  [],
  ["viktor-vektor-sit-down-and-relax", "river-ward-detective-on-the-hunt"],
);
variant(blue, "ryb-det", [["afterparty-at-lizzie-s", "detonate", 3]]);
variant(blue, "ryb-edge", [["afterparty-at-lizzie-s", "over-the-edge", 3]]);
variant(blue, "ryb-meredith", [["delamain-cab", "meredith-stout-stone-cold-corpo", 3]]);
variant(johnny, "johnny-det", [["corporate-surveillance", "detonate", 3]]);
variant(johnny, "johnny-edge", [["corporate-surveillance", "over-the-edge", 3]]);
variant(johnny, "johnny-meredith", [
  ["minotaur", "meredith-stout-stone-cold-corpo", 2],
  ["corporate-surveillance", "meredith-stout-stone-cold-corpo", 1],
]);
variant(johnny, "johnny-racer", [["corpo-security", "valentino-street-racer", 3]]);
variant(johnny, "johnny-smasher", [], ["v-streetkid", "adam-smasher-ender-of-legends"]);
variant(rry, "rry-det3", [
  ["carnage-at-the-colosseum", "detonate", 1],
  ["carnage-at-the-colosseum", "over-the-edge", 1],
]);
variant(rry, "rry-huscle", [["trauma-team-operatives", "swordwise-huscle", 3]]);
variant(rry, "rry-royce", [], ["dexter-deshawn-off-the-grid", "royce-psycho-on-the-edge"]);
variant(rry, "rry-river", [], ["muamar-reyes-el-capitan", "river-ward-detective-on-the-hunt"]);
variant(rrg, "rrg-zealots", [
  ["valentino-street-racer", "maelstrom-zealots", 1],
  ["maxtac-av", "maelstrom-zealots", 1],
]);
const all = [...originals, ...generated];
if (new Set(all.map(deckKey)).size !== all.length) throw Error("duplicate decks");
interface Stage {
  pilot: Pilot;
  sizes: [number, number, number];
  ranks: Array<ReturnType<typeof summarizeCells> & { deck: string }>;
  cells: Cell[];
  comparisons?: Array<ReturnType<typeof pairedDifference> & { baseline: string }>;
}
const stages: Record<string, Stage> = {};
let locked: { finalist: string; controls: string[] } | undefined;
function save(complete = false) {
  writeFileSync(
    values.out!,
    JSON.stringify({ all, rivals: v1.rivals, stages, locked, complete }, null, 2),
    {
      flag: "w",
    },
  );
}
writeFileSync(values.out, "", { flag: "wx" });

async function run(name: string, candidates: Candidate[], pilot: Pilot, sizes: Stage["sizes"]) {
  const merged = await runGauntlet({
    candidates,
    rivals: v1.rivals,
    pairs: sizes,
    pilot,
    seed: "meta-nov12-v2/" + name,
    workers,
    chunkSize: 4,
  });
  const ranks = candidates
    .map((deck) => ({
      deck: deck.id,
      ...summarizeCells(merged.filter((cell) => cell.candidate === deck.id)),
    }))
    .sort((a, b) => b.score - a.score || b.worst - a.worst || a.deck.localeCompare(b.deck));
  stages[name] = { pilot, sizes, ranks, cells: merged };
  save();
  console.log(
    name,
    ranks.map((rank) => [
      rank.deck,
      rank.score,
      rank.matchup.map((cell) => cell.wins),
      rank.invalid,
    ]),
  );
  return ranks;
}
const find = (id: string) => {
  const deck = all.find((entry) => entry.id === id);
  if (!deck) throw new Error(`Unknown deck: ${id}`);
  return deck;
};
const scout = await run("screen", all, "tactical-lite", [4, 2, 2]);
const top = scout.slice(0, 7).map((rank) => find(rank.deck));
for (const control of [red, rry]) if (!top.includes(control)) top.push(control);
const selection = await run("selection", top, "tactical-lite", [10, 10, 10]);
const finalist = find(selection[0]!.deck);
const controls = [...new Set([finalist, red, rry])];
if (controls.length === 2) controls.push(find(selection[1]!.deck));
locked = { finalist: finalist.id, controls: controls.slice(1).map((deck) => deck.id) };
save();
await run("holdout-tactical", controls, "tactical-lite", [30, 30, 30]);
await run("holdout-greedy", controls, "greedy", [24, 24, 24]);
for (const name of ["holdout-tactical", "holdout-greedy"]) {
  const stage = stages[name]!;
  stage.comparisons = controls.slice(1).map((deck) => ({
    baseline: deck.id,
    ...pairedDifference(
      stage.cells.filter((cell) => cell.candidate === finalist.id),
      stage.cells.filter((cell) => cell.candidate === deck.id),
      name,
    ),
  }));
}
save(true);
