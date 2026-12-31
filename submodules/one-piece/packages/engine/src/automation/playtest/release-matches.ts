import { isDeepStrictEqual, parseArgs } from "node:util";
import {
  getAllCards,
  isOnePieceCardAllowedByDeckRules,
  validateDeckForFormat,
} from "@tcg/op-cards";
import type { OPCard } from "@tcg/op-types";
import { replayMatch } from "../../core.ts";
import type { MatchConfig, MatchPlayerConfig } from "../../types.ts";
import { runBotMatch } from "../bot-harness.ts";
import { greedyStrategy, randomStrategy, valueRankedStrategy } from "../bot-strategies.ts";
import { auditFinalState } from "./invariant-audit.ts";
import { auditSeatLeakage } from "./projection-audit.ts";

const strategies = [greedyStrategy, valueRankedStrategy, randomStrategy];

// These decks exercise a release across multiple colors. They are never
// published as starter decks, format recommendations or strategy benchmarks.
export function releasePool(products: readonly string[]) {
  const wanted = new Set(products);
  const cards = getAllCards().filter((card) => wanted.has(card.id.split("-")[0]!));
  for (const product of wanted) {
    if (!cards.some((card) => card.id.startsWith(product + "-")))
      throw new Error("No card numbers for product " + product);
  }
  const main = cards.filter((card) => ["character", "event", "stage"].includes(card.cardType));
  const leaders = cards.filter((card) => card.cardType === "leader" && !card.designatedEventsOnly);
  if (!leaders.length) throw new Error("Include a product with a Standard Leader");
  return { leaders, main };
}

type Pool = ReturnType<typeof releasePool>;

function buildDeck(pool: Pool, leader: OPCard, start: number): MatchPlayerConfig {
  const eligible = pool.main.filter(
    (card) =>
      card.color.every((color) => leader.color.includes(color)) &&
      isOnePieceCardAllowedByDeckRules(card, leader.effects?.deckBuildingRules ?? []),
  );
  if (eligible.length < 13) throw new Error(leader.id + ": include more products for this Leader");
  const mainDeck = Array.from(
    { length: 50 },
    (_, i) => eligible[(start + i) % eligible.length]!.id,
  );
  const copies = new Map<string, number>();
  for (const id of mainDeck) copies.set(id, (copies.get(id) ?? 0) + 1);
  const result = validateDeckForFormat("standard", [
    { cardId: leader.id, quantity: 1 },
    ...Array.from(copies, ([cardId, quantity]) => ({ cardId, quantity })),
    { cardId: "DON-001", quantity: 10 },
  ]);
  if (!result.valid)
    throw new Error(
      leader.id +
        " " +
        result.rules
          .filter((rule) => !rule.passed)
          .map((rule) => rule.message)
          .join(", "),
    );
  return { leaderCardId: leader.id, mainDeck, playerName: leader.id, donDeckCount: 10 };
}

export function releaseMatchConfig(pool: Pool, round: number, index: number): MatchConfig {
  if (!Number.isSafeInteger(round) || round < 0 || !pool.leaders[index])
    throw new Error("Invalid release round or Leader index");
  const count = pool.leaders.length;
  const opponent = count === 1 ? 0 : (index + 1 + (round % (count - 1))) % count;
  // Rotate card numbers and opponents without depending on Math.random().
  return {
    firstPlayer: round % 2 ? "north" : "south",
    seed: "refresh-" + round + "-" + index,
    shuffleDecks: true,
    openingHandSize: 5,
    skipFirstTurnDraw: true,
    maxCharacterSlots: 5,
    players: {
      south: buildDeck(pool, pool.leaders[index]!, round * 17 + index * 7),
      north: buildDeck(pool, pool.leaders[opponent]!, (round + count) * 17 + opponent * 7),
    },
  };
}

export function verifyReleaseMatch(pool: Pool, round: number, index: number) {
  const config = releaseMatchConfig(pool, round, index);
  const result = runBotMatch(
    config,
    {
      south: strategies[round % strategies.length]!,
      north: strategies[(round + 1) % strategies.length]!,
    },
    { maxCommands: 750 },
  );
  const state = result.finalState;
  if (
    result.termination !== "rules-win" ||
    !state.winner ||
    result.illegalCommands ||
    result.commandHistory.some((command) => command.seat === "judge") ||
    state.capabilityHistory.length
  )
    throw new Error(
      JSON.stringify({
        termination: result.termination,
        illegal: result.illegalCommands,
        capabilities: state.capabilityHistory,
      }),
    );
  const invariants = auditFinalState(state);
  if (!invariants.ok) throw new Error(JSON.stringify(invariants.violations));
  const projection = auditSeatLeakage(state);
  if (!projection.ok) throw new Error(JSON.stringify(projection.leaks));

  // Exercise the JSON boundary. An omitted optional field and an explicit
  // undefined value have the same persisted representation.
  const saved = JSON.parse(JSON.stringify({ config, commands: result.commandHistory }));
  const replay = replayMatch(saved.config, saved.commands);
  if (
    !replay.results.every((step) => step.accepted) ||
    !isDeepStrictEqual(JSON.parse(JSON.stringify(state)), JSON.parse(JSON.stringify(replay.state)))
  )
    throw new Error("Replay diverged");
  const plays = result.commandHistory.flatMap((cmd) =>
    cmd.type === "playCard" ? [state.cards[cmd.instanceId]!.cardId] : [],
  );
  return { seed: config.seed, winner: state.winner, commands: result.totalCommands, plays };
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      sets: { type: "string" },
      rounds: { type: "string", default: "1" },
      from: { type: "string", default: "0" },
    },
  });
  const rounds = Number(values.rounds),
    start = Number(values.from);
  if (
    !values.sets ||
    !Number.isSafeInteger(rounds) ||
    rounds <= 0 ||
    !Number.isSafeInteger(start) ||
    start < 0 ||
    !Number.isSafeInteger(start + rounds)
  )
    throw new Error("Use --sets EB05,OP18,ST37,ST38 --from 0 --rounds 1");
  const pool = releasePool(values.sets.split(",").map((value) => value.trim().toUpperCase()));
  const played = new Set<string>();
  let commands = 0,
    matches = 0;
  for (let round = start; round < start + rounds; round++) {
    for (let i = 0; i < pool.leaders.length; i++) {
      try {
        const result = verifyReleaseMatch(pool, round, i);
        commands += result.commands;
        for (const id of result.plays) played.add(id);
        matches++;
      } catch (error) {
        throw new Error("Failed at refresh-" + round + "-" + i + " (" + pool.leaders[i]!.id + ")", {
          cause: error,
        });
      }
    }
    console.error("Completed round", round);
  }
  console.log(
    JSON.stringify(
      {
        sets: values.sets,
        start,
        rounds,
        matches,
        commands,
        leaders: pool.leaders.map((card) => card.id),
        distinctPlayCommands: played.size,
        withoutPlayCommand: pool.main.filter((card) => !played.has(card.id)).map((card) => card.id),
      },
      null,
      2,
    ),
  );
}
