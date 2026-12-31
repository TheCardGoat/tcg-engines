import { parseArgs } from "node:util";
import { writeFileSync } from "node:fs";
import { searchMeta } from "./meta-deck-search.ts";

const { values } = parseArgs({
  options: {
    seed: { type: "string" },
    out: { type: "string" },
    workers: { type: "string", default: "6" },
    generations: { type: "string", default: "2" },
    children: { type: "string", default: "16" },
    "discovery-pilot": { type: "string", default: "greedy" },
    "tactical-pilot": { type: "string", default: "tactical-lite" },
    "discovery-pairs": { type: "string", default: "4" },
    "selection-pairs": { type: "string", default: "12" },
    "tactical-selection-pairs": { type: "string", default: "4" },
    "holdout-pairs": { type: "string", default: "40" },
    "tactical-holdout-pairs": { type: "string", default: "16" },
  },
});
function count(value: string, name: string): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1) throw new Error(`--${name} must be a positive integer`);
  return n;
}
if (!values.seed || !values.out) throw new Error("--seed and --out are required");
const discoveryPilot = values["discovery-pilot"];
if (
  discoveryPilot !== "greedy" &&
  discoveryPilot !== "tactical-lite" &&
  discoveryPilot !== "tactical"
) {
  throw new Error("--discovery-pilot must be greedy, tactical-lite, or tactical");
}
const tacticalPilot = values["tactical-pilot"];
if (tacticalPilot !== "tactical-lite" && tacticalPilot !== "tactical") {
  throw new Error("--tactical-pilot must be tactical-lite or tactical");
}
const result = await searchMeta(
  {
    seed: values.seed,
    workers: count(values.workers, "workers"),
    generations: count(values.generations, "generations"),
    children: count(values.children, "children"),
    discoveryPilot,
    tacticalPilot,
    discoveryPairs: count(values["discovery-pairs"], "discovery-pairs"),
    selectionPairs: count(values["selection-pairs"], "selection-pairs"),
    tacticalSelectionPairs: count(values["tactical-selection-pairs"], "tactical-selection-pairs"),
    holdoutPairs: count(values["holdout-pairs"], "holdout-pairs"),
    tacticalHoldoutPairs: count(values["tactical-holdout-pairs"], "tactical-holdout-pairs"),
  },
  (stage) => console.log(JSON.stringify(stage)),
);
writeFileSync(values.out, JSON.stringify(result, null, 2) + "\n", { flag: "wx" });
