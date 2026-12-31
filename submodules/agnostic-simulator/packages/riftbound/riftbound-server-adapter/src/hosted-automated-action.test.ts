import { describe, expect, it } from "vitest";
import { riftboundCatalog } from "@tcg/riftbound-cards";
import { tournamentDecks, type DeckList } from "@tcg/riftbound-engine";
import type { DeckEntry } from "@tcg/shared/game-adapter";
import type { ServerEngineCreateInput } from "@tcg/shared/game-engine";
import { createRiftboundAutomatedGameAdapter } from "./automated-adapter";
import { RIFTBOUND_AUTOMATED_PROFILE, RiftboundAutomatedServerEngine } from "./automated-engine";

const context = { gameId: "riftbound-hosted-bot", sourceAuthority: "server" as const };
const EXPERT = "expert";
/** Generous hosted-loop bound; full tournament-deck matches finish well below this. */
const MAXIMUM_DISPATCHES = 1200;
/** Full-information expert searches are slow, especially under host load. */
const MATCH_TIMEOUT_MS = 570_000;

async function hostedEngine(
  leftDeckId: string,
  rightDeckId: string,
  seed: string,
): Promise<{
  engine: RiftboundAutomatedServerEngine;
}> {
  const adapter = createRiftboundAutomatedGameAdapter(riftboundCatalog);
  const left = tournamentDecks[leftDeckId]!;
  const right = tournamentDecks[rightDeckId]!;
  const entries = (deck: DeckList): DeckEntry[] => [
    { cardId: deck.legend, qty: 1, sectionId: "legend" },
    ...[deck.champion, ...deck.main].map((cardId) => ({ cardId, qty: 1, sectionId: "main" })),
    ...deck.runes.map((cardId) => ({ cardId, qty: 1, sectionId: "rune" })),
    ...deck.battlefields.map((cardId) => ({ cardId, qty: 1, sectionId: "battlefield" })),
    ...(deck.sideboard ?? []).map((cardId) => ({ cardId, qty: 1, sectionId: "side" })),
  ];
  const cardsMaps = adapter.buildCardInstances([
    { owner: "bot_1", deck: entries(left) },
    { owner: "bot_2", deck: entries(right) },
  ]);
  cardsMaps.deckDeclarationsByOwnerId = {
    bot_1: { chosenChampionId: left.champion },
    bot_2: { chosenChampionId: right.champion },
  };
  const input: ServerEngineCreateInput = {
    gameSlug: "riftbound",
    executionProfile: RIFTBOUND_AUTOMATED_PROFILE,
    player1Id: "bot_1",
    player2Id: "bot_2",
    seed,
    cardsMaps,
    firstTurnPlayerId: "bot_1",
    formatId: "standard",
    seriesContext: {
      version: 1,
      battlefieldsByOwnerId: {
        bot_1: left.battlefields[0]!,
        bot_2: right.battlefields[0]!,
      },
    },
  };
  return { engine: (await adapter.createServerEngine!(input)) as RiftboundAutomatedServerEngine };
}

interface HostedMatchResult {
  readonly finished: boolean;
  readonly dispatches: number;
  readonly firstFailure: { readonly family: string; readonly error: string } | undefined;
  readonly winnerId: string | undefined;
}

/** Drives both seats through the hosted bot entrypoint until the match ends. */
async function playHostedBotMatch(
  leftDeckId: string,
  rightDeckId: string,
  seed: string,
): Promise<{ engine: RiftboundAutomatedServerEngine; result: HostedMatchResult }> {
  const { engine } = await hostedEngine(leftDeckId, rightDeckId, seed);
  for (let dispatches = 0; dispatches < MAXIMUM_DISPATCHES; dispatches += 1) {
    if (engine.hasGameEnded()) {
      return {
        engine,
        result: {
          finished: true,
          dispatches,
          firstFailure: undefined,
          winnerId: engine.getGameEndResult()?.winnerId,
        },
      };
    }
    const actorId = engine.getActivePlayerId();
    if (!actorId) {
      return {
        engine,
        result: { finished: false, dispatches, firstFailure: undefined, winnerId: undefined },
      };
    }
    const result = engine.takeAutomatedAction({ strategyId: EXPERT }, context);
    if (!result.finalResult.success) {
      return {
        engine,
        result: {
          finished: false,
          dispatches,
          firstFailure: {
            family: result.selectedCandidate?.family ?? result.blocked?.reason ?? "unknown",
            error: result.finalResult.error ?? "unknown",
          },
          winnerId: undefined,
        },
      };
    }
    expect(result.finalResult.acceptedMoveRecord?.actorId).toBe(actorId);
    expect(result.finalResult.acceptedMoveRecord?.sourceAuthority).toBe("server");
  }
  return {
    engine,
    result: {
      finished: false,
      dispatches: MAXIMUM_DISPATCHES,
      firstFailure: undefined,
      winnerId: undefined,
    },
  };
}

describe("Riftbound hosted bot automation", () => {
  it(
    "finishes an expert bot-vs-bot match on post-ban tournament decks with zero rejected dispatches, then blocks",
    { timeout: MATCH_TIMEOUT_MS },
    async () => {
      const { engine, result } = await playHostedBotMatch(
        "budapest-ornn",
        "budapest-irelia",
        "hosted-bot-4021",
      );
      expect(result.firstFailure).toBeUndefined();
      expect(result.finished).toBe(true);
      expect(result.winnerId).toBeDefined();
      expect(engine.hasGameEnded()).toBe(true);
      expect(result.dispatches).toBeLessThan(MAXIMUM_DISPATCHES);
      const after = engine.takeAutomatedAction({ strategyId: EXPERT }, context);
      const finalResult = after.finalResult;
      expect(finalResult.success).toBe(false);
      if (!finalResult.success) expect(finalResult.errorCode).toBe("MOVE_NOT_AVAILABLE");
      expect(after.blocked).toEqual({ reason: "no-active-actor" });
    },
  );

  it(
    "finishes a second deck pair on another seed with zero rejected dispatches",
    { timeout: MATCH_TIMEOUT_MS },
    async () => {
      const { engine, result } = await playHostedBotMatch(
        "budapest-master-yi",
        "budapest-lillia",
        "hosted-bot-9184",
      );
      expect(result.firstFailure).toBeUndefined();
      expect(result.finished).toBe(true);
      expect(result.winnerId).toBeDefined();
      expect(engine.hasGameEnded()).toBe(true);
    },
  );

  it("resolves unknown strategy ids to the hosted default budget", async () => {
    const { engine } = await hostedEngine("budapest-ornn", "budapest-irelia", "hosted-bot-23");
    const before = engine.getStateID();
    const actor = engine.getActivePlayerId();
    expect(actor).toBeDefined();
    const result = engine.takeAutomatedAction({ strategyId: "not-a-strategy" }, context);
    expect(result.finalResult.success).toBe(true);
    expect(result.strategyId).toBe(EXPERT);
    expect(engine.getStateID()).toBeGreaterThan(before);
  });

  it("serves explicit opt-in strategy ids under their own reported id", async () => {
    const { engine } = await hostedEngine("budapest-irelia", "budapest-ornn", "hosted-bot-31");
    const before = engine.getStateID();
    const result = engine.takeAutomatedAction({ strategyId: "expert-full" }, context);
    expect(result.finalResult.success).toBe(true);
    expect(result.strategyId).toBe("expert-full");
    expect(result.fallbackTaken).toBeUndefined();
    expect(typeof result.selectedCandidate?.family).toBe("string");
    expect(engine.getStateID()).toBe(before + 1);
    const fast = engine.takeAutomatedAction({ strategyId: "expert-fast" }, context);
    expect(fast.finalResult.success).toBe(true);
    expect(fast.strategyId).toBe("expert-fast");
    expect(fast.fallbackTaken).toBeUndefined();
  }, 60_000);

  it("returns the hosted BotActionResult shape on accepted actions", async () => {
    const { engine } = await hostedEngine("budapest-irelia", "budapest-ornn", "hosted-bot-29");
    const result = engine.takeAutomatedAction({}, context);
    expect(result.finalResult.success).toBe(true);
    expect(typeof result.finalResult.stateID).toBe("number");
    expect(result.strategyId).toBe(EXPERT);
    expect(typeof result.selectedCandidate?.family).toBe("string");
  });
});
