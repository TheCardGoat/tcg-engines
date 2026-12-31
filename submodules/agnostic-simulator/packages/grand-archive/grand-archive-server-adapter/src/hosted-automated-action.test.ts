import { describe, expect, it } from "vitest";
import { grandArchiveCards } from "@tcg/grand-archive-cards";
import {
  createGrandArchiveMatchInitialState,
  createGrandArchiveMatchProgram,
} from "@tcg/grand-archive-engine/runtime";
import { GrandArchiveMatchRuntime } from "@tcg/grand-archive-engine/simulator";
import { resolveGrandArchiveTextDeck } from "@tcg/grand-archive-engine/automation";
import { GrandArchiveServerEngine } from "./server-engine.ts";
import { grandArchivePracticeDecks } from "./practice.ts";

const context = { gameId: "ga-hosted-bot", sourceAuthority: "server" as const };
const CHAMPION_PROFILE = "champion-profile";
/** Generous hosted-loop bound; full practice-deck matches finish well below this. */
const MAXIMUM_ACTIONS = 1500;
/** Legal-command enumeration on full decks is slow under load. */
const MATCH_TIMEOUT_MS = 300_000;

function hostedEngine(
  playerDeckIndex: number,
  opponentDeckIndex: number,
  seed: number,
): GrandArchiveServerEngine {
  const program = createGrandArchiveMatchProgram(grandArchiveCards);
  const deck = resolveGrandArchiveTextDeck(
    program,
    grandArchivePracticeDecks[playerDeckIndex]!.deck,
  );
  const opponent = resolveGrandArchiveTextDeck(
    program,
    grandArchivePracticeDecks[opponentDeckIndex]!.deck,
  );
  const initialState = createGrandArchiveMatchInitialState(program, {
    mode: "standard",
    players: [
      { id: "bot_1", name: "bot_1", ...deck },
      { id: "bot_2", name: "bot_2", ...opponent },
    ],
    firstPlayerId: "bot_1",
    randomSeed: seed,
  });
  return new GrandArchiveServerEngine(program, new GrandArchiveMatchRuntime(program, initialState));
}

interface HostedMatchResult {
  readonly finished: boolean;
  readonly actions: number;
  readonly firstFailure: { readonly move: string; readonly error: string } | undefined;
  readonly winnerId: string | undefined;
}

/** Drives both seats through the hosted bot entrypoint until the match ends or fails. */
function playHostedBotMatch(
  engine: GrandArchiveServerEngine,
  strategyByActor: (actorId: string) => string | undefined,
): HostedMatchResult {
  let winnerId: string | undefined;
  for (let actions = 0; actions < MAXIMUM_ACTIONS; actions += 1) {
    if (engine.hasGameEnded()) {
      winnerId = engine.getGameEndResult()?.winnerId;
      return { finished: true, actions, firstFailure: undefined, winnerId };
    }
    const actorId = engine.getActivePlayerId();
    if (!actorId) {
      return { finished: false, actions, firstFailure: undefined, winnerId: undefined };
    }
    const result = engine.takeAutomatedAction(
      strategyByActor(actorId) === undefined ? {} : { strategyId: strategyByActor(actorId) },
      context,
    );
    if (!result.finalResult.success) {
      return {
        finished: false,
        actions,
        firstFailure: {
          move: result.selectedCandidate?.family ?? result.blocked?.reason ?? "unknown",
          error: result.finalResult.error ?? "unknown",
        },
        winnerId: undefined,
      };
    }
  }
  return {
    finished: false,
    actions: MAXIMUM_ACTIONS,
    firstFailure: undefined,
    winnerId: undefined,
  };
}

describe("Grand Archive hosted bot automation", () => {
  it(
    "finishes a champion-profile bot-vs-bot match on practice decks",
    { timeout: MATCH_TIMEOUT_MS },
    () => {
      const engine = hostedEngine(0, 1, 7);
      const result = playHostedBotMatch(engine, () => CHAMPION_PROFILE);
      expect(result.firstFailure).toBeUndefined();
      expect(result.finished).toBe(true);
      expect(result.winnerId).toBeDefined();
      expect(engine.hasGameEnded()).toBe(true);
    },
  );

  it(
    "finishes a champion-profile match with reversed deck order on another seed",
    { timeout: MATCH_TIMEOUT_MS },
    () => {
      const engine = hostedEngine(1, 0, 19);
      const result = playHostedBotMatch(engine, () => CHAMPION_PROFILE);
      expect(result.firstFailure).toBeUndefined();
      expect(result.finished).toBe(true);
      expect(result.winnerId).toBeDefined();
    },
  );

  it(
    "finishes a value-extract bot-vs-bot match on practice decks",
    { timeout: MATCH_TIMEOUT_MS },
    () => {
      const engine = hostedEngine(0, 1, 7);
      const result = playHostedBotMatch(engine, () => "value-extract");
      expect(result.firstFailure).toBeUndefined();
      expect(result.finished).toBe(true);
      expect(result.winnerId).toBeDefined();
    },
  );

  it("resolves unknown strategy ids to the champion-profile default", () => {
    const engine = hostedEngine(0, 1, 23);
    const before = engine.getStateID();
    const actor = engine.getActivePlayerId();
    expect(actor).toBeDefined();
    const result = engine.takeAutomatedAction({ strategyId: "not-a-strategy" }, context);
    expect(result.finalResult.success).toBe(true);
    expect(result.strategyId).toBe(CHAMPION_PROFILE);
    expect(engine.getStateID()).toBeGreaterThan(before);
    expect(engine.replayJournal.commands.at(-1)?.actorId).toBe(actor);
  });

  it("returns the hosted BotActionResult shape on accepted actions", () => {
    const engine = hostedEngine(1, 0, 29);
    const result = engine.takeAutomatedAction({}, context);
    expect(result.finalResult.success).toBe(true);
    expect(typeof result.finalResult.stateID).toBe("number");
    expect(result.strategyId).toBe(CHAMPION_PROFILE);
    expect(typeof result.selectedCandidate?.family).toBe("string");
  });

  it(
    "blocks with no-active-actor once the match is finished",
    { timeout: MATCH_TIMEOUT_MS },
    () => {
      const engine = hostedEngine(0, 1, 31);
      const match = playHostedBotMatch(engine, () => CHAMPION_PROFILE);
      expect(match.finished).toBe(true);
      const after = engine.takeAutomatedAction({ strategyId: CHAMPION_PROFILE }, context);
      expect(after.finalResult.success).toBe(false);
      expect(after.finalResult.errorCode).toBe("MOVE_NOT_AVAILABLE");
      expect(after.blocked).toEqual({ reason: "no-active-actor" });
    },
  );
});
