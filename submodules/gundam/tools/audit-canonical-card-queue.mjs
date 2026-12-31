#!/usr/bin/env node

import { readFileSync } from "node:fs";
import { cardAuditSources } from "./card-audit-sources.ts";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const STATE_PATH = join(ROOT, "docs", "card-audit", "inventory-state.json");
const SET_ORDER = [
  "gd01",
  "gd02",
  "gd03",
  "gd04",
  "gd05",
  "gd06",
  "eb01",
  "st01",
  "st02",
  "st03",
  "st04",
  "st05",
  "st06",
  "st07",
  "st08",
  "st09",
  "st10",
  "st11",
  "st12",
  "st13",
  "st14",
  "t",
];

function setRank(set) {
  const rank = SET_ORDER.indexOf(set);
  return rank === -1 ? Number.MAX_SAFE_INTEGER : rank;
}

function preferCanonicalOwner(current, candidate) {
  if (!current) return candidate;
  if (current.set === "beta" && candidate.set !== "beta") return candidate;
  if (current.set !== "beta" && candidate.set === "beta") return current;
  return candidate.path.localeCompare(current.path) < 0 ? candidate : current;
}

const state = JSON.parse(readFileSync(STATE_PATH, "utf8"));
if ("verifiedSets" in state) {
  throw new Error("inventory-state.json must use explicit verifiedCardIds, not verifiedSets.");
}
const verifiedCardIds = new Set(state.verifiedCardIds);

const definitions = (await cardAuditSources()).map(({ card, set, path, testPath }) => ({
  cardNumber: card.cardNumber,
  canonicalId: card.canonicalId,
  name: card.name,
  type: card.type,
  set,
  path,
  testPath,
  hasAbility: !!(card.effects?.length || card.keywordEffects?.length),
}));

const canonicalById = new Map();
for (const definition of definitions) {
  canonicalById.set(
    definition.canonicalId,
    preferCanonicalOwner(canonicalById.get(definition.canonicalId), definition),
  );
}

const canonicalAbilityCards = [...canonicalById.values()].filter((card) => card.hasAbility);
const remaining = canonicalAbilityCards
  .filter((card) => !verifiedCardIds.has(card.cardNumber))
  .sort(
    (a, b) =>
      setRank(a.set) - setRank(b.set) ||
      a.cardNumber.localeCompare(b.cardNumber, "en", { numeric: true }) ||
      a.path.localeCompare(b.path),
  );

const waveSizeArg = process.argv.find((arg) => arg.startsWith("--wave-size="));
const waveSize = waveSizeArg ? Number.parseInt(waveSizeArg.split("=")[1] ?? "", 10) : undefined;
const queue = waveSize === undefined ? remaining : remaining.slice(0, waveSize);

if (process.argv.includes("--json")) {
  console.log(
    JSON.stringify(
      {
        definitions: definitions.length,
        canonicalCards: canonicalById.size,
        canonicalAbilityCards: canonicalAbilityCards.length,
        verifiedAbilityCards: canonicalAbilityCards.length - remaining.length,
        remainingAbilityCards: remaining.length,
        queue,
      },
      null,
      2,
    ),
  );
} else {
  console.log(`Definitions: ${definitions.length}`);
  console.log(`Canonical cards: ${canonicalById.size}`);
  console.log(`Canonical ability cards: ${canonicalAbilityCards.length}`);
  console.log(`Verified ability cards: ${canonicalAbilityCards.length - remaining.length}`);
  console.log(`Remaining ability cards: ${remaining.length}`);
  console.log("");
  for (const [index, card] of queue.entries()) {
    console.log(
      `${String(index + 1).padStart(3, "0")} ${card.cardNumber} ${card.name} | ${card.path} | ${card.testPath}`,
    );
  }
}
