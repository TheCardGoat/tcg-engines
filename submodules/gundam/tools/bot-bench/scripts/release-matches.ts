/**
 * Optional release check. Use the same decks and seeds on both sides of
 * a fix. Each round tries each color pair in both seats with fixed policies.
 */
import { parseArgs } from "node:util";
import { isGundamSetReleased } from "@tcg/gundam-cards";
import {
  GUNDAM_EN_US_CONSTRUCTED_FORMAT_ID,
  GUNDAM_EN_US_OFFICIAL_FORMAT_POLICIES,
  GUNDAM_MAIN_DECK_SIZE,
  GUNDAM_MAX_COPIES_PER_CARD,
  GUNDAM_RESOURCE_DECK_SIZE,
  greedyLegalStrategy,
  playMatch,
  selectGundamFormatLegalityPolicy,
  validateDeckList,
  valueRankedStrategy,
  type DeckList,
} from "@tcg/gundam-engine";
import { buildBenchRuntime, buildCatalog, PLAYER_ONE, PLAYER_TWO } from "../src/runtime.ts";

const { values } = parseArgs({
  options: {
    sets: { type: "string" },
    "as-of": { type: "string" },
    "seed-base": { type: "string" },
    rounds: { type: "string", default: "1" },
    from: { type: "string", default: "0" },
  },
});
const rounds = Number(values.rounds),
  start = Number(values.from),
  date = values["as-of"];
if (
  !date ||
  !values.sets ||
  !values["seed-base"] ||
  !Number.isSafeInteger(start) ||
  start < 0 ||
  !Number.isSafeInteger(rounds) ||
  rounds < 1 ||
  !Number.isSafeInteger(start + rounds)
)
  throw new Error(
    "Use --sets GD06,ST11,ST12 --as-of 2026-12-20 --seed-base dec20-gd06 --rounds 1 --from 0",
  );

const catalog = buildCatalog();
const sets = values.sets.split(",").map((value) => value.trim().toUpperCase());
const formatLegality = {
  asOf: date,
  formatId: GUNDAM_EN_US_CONSTRUCTED_FORMAT_ID,
  policies: GUNDAM_EN_US_OFFICIAL_FORMAT_POLICIES,
};
const policy = selectGundamFormatLegalityPolicy(formatLegality);
if (!policy) throw new Error("No reviewed policy for " + date);

const pool = [...catalog.values()]
  .filter((card) => card.type !== "resource" && sets.includes(card.cardNumber.split("-")[0]!))
  .sort((a, b) => a.cardNumber.localeCompare(b.cardNumber));
for (const set of sets) {
  if (!isGundamSetReleased(set, date) || !pool.some((c) => c.cardNumber.startsWith(set + "-")))
    throw new Error("Expected released main deck cards for " + set);
}
const colors = [
  ...new Set(
    pool.map((card) => {
      if (card.color === undefined) throw new Error("Missing deck color for " + card.cardNumber);
      return card.color;
    }),
  ),
].sort((a, b) => a.localeCompare(b));
const pairs = colors.flatMap((first, i) => colors.slice(i + 1).map((second) => [first, second]));
if (!pairs.length) throw new Error("Include products with at least two colors");
const groups = (policy.compositionRestrictions ?? []).filter(
  (rule) => rule.kind === "mutually-exclusive-identities",
);

function deck(index: number, round: number): DeckList {
  const pair = pairs[index]!;
  const eligible = pool.filter((card) => card.color !== undefined && pair.includes(card.color));
  const excluded = new Set<string>();
  for (const group of groups) {
    const ids = group.cardIds.filter((id) => eligible.some((card) => card.cardNumber === id));
    for (const id of ids) if (id !== ids[round % ids.length]) excluded.add(id);
  }
  const selected = eligible.filter((card) => !excluded.has(card.cardNumber));
  if (selected.length < Math.ceil(GUNDAM_MAIN_DECK_SIZE / GUNDAM_MAX_COPIES_PER_CARD))
    throw new Error("Include more products for " + pair.join("/"));
  const copies = new Map<string, number>();
  for (let i = 0; i < GUNDAM_MAIN_DECK_SIZE; i++) {
    const id = selected[(round * 13 + i) % selected.length]!.cardNumber;
    copies.set(id, (copies.get(id) ?? 0) + 1);
  }
  const list = {
    name: pair.join("-") + "-" + round,
    cards: Array.from(copies, ([cardNumber, count]) => ({ cardNumber, count })),
    resource: { cardNumber: "R-001", count: GUNDAM_RESOURCE_DECK_SIZE },
  };
  const validation = validateDeckList(list, { catalog, formatLegality });
  if (!validation.ok) throw new Error(list.name + " " + validation.errors.join(", "));
  return list;
}

const strategies = new Map([
  [PLAYER_ONE, greedyLegalStrategy],
  [PLAYER_TWO, valueRankedStrategy],
]);
const included = new Set<string>();
const failures: { seed: string; decks: string[]; termination: string; errors: string[] }[] = [];
let games = 0,
  commands = 0;
for (let round = start; round < start + rounds; round++) {
  for (let i = 0; i < pairs.length; i++) {
    const seed = values["seed-base"] + "-" + i + "-" + round;
    const opponent = pairs.length === 1 ? 0 : (i + 1 + (round % (pairs.length - 1))) % pairs.length;
    const a = deck(i, round),
      b = deck(opponent, round + 4);
    for (const list of [a, b]) for (const entry of list.cards) included.add(entry.cardNumber);
    for (const [p1Deck, p2Deck] of [
      [a, b],
      [b, a],
    ] as const) {
      const { runtime, staticResources } = buildBenchRuntime({ p1Deck, p2Deck, seed });
      const errors = new Set<string>();
      const result = playMatch(runtime, strategies, staticResources, {
        maxActions: 1500,
        trace: false,
        plannerOptions: {
          decisionSink(decision) {
            for (const attempt of decision.attemptDetails)
              if (!attempt.success)
                errors.add(
                  [
                    decision.playerId,
                    decision.turnNumber,
                    attempt.candidate.family,
                    attempt.errorCode,
                  ].join("/"),
                );
          },
        },
      });
      games++;
      commands += result.actionCount;
      if (result.termination !== "game-won" || !result.winner || errors.size)
        failures.push({
          seed,
          decks: [p1Deck.name, p2Deck.name],
          termination: result.termination,
          errors: [...errors],
        });
    }
  }
  console.error("Completed round", round);
}
console.log(
  JSON.stringify(
    {
      sets,
      date,
      policy: policy.id,
      start,
      rounds,
      seedBase: values["seed-base"],
      games,
      commands,
      failures,
      included: included.size,
      unused: pool.filter((c) => !included.has(c.cardNumber)).map((c) => c.cardNumber),
    },
    null,
    2,
  ),
);
if (failures.length) process.exitCode = 1;
