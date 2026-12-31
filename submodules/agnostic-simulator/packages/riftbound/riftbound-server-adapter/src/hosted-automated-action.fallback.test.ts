import { describe, expect, it, vi } from "vitest";
import { riftboundCatalog } from "@tcg/riftbound-cards";
import { tournamentDecks, type DeckList } from "@tcg/riftbound-engine";
import type { DeckEntry } from "@tcg/shared/game-adapter";
import type { ServerEngineCreateInput } from "@tcg/shared/game-engine";

/**
 * Forces the first strategy choice to carry a bogus card reference so the
 * dispatch is rejected and the first-legal fallback has to run. The rejected
 * plan must leave no state, history or clock trace behind. `throwRemaining`
 * instead makes the strategy itself throw, exercising the same recovery.
 */
const sabotage = vi.hoisted(() => ({ remaining: 0, throwRemaining: 0 }));

vi.mock("@tcg/riftbound-engine", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tcg/riftbound-engine")>();
  return {
    ...actual,
    chooseRiftboundHostedCommand: (
      ...args: Parameters<typeof actual.chooseRiftboundHostedCommand>
    ) => {
      if (sabotage.throwRemaining > 0) {
        sabotage.throwRemaining -= 1;
        throw new Error("sabotaged Riftbound hosted strategy");
      }
      const chosen = actual.chooseRiftboundHostedCommand(...args);
      if (chosen && sabotage.remaining > 0) {
        sabotage.remaining -= 1;
        return {
          family: chosen.family,
          actions: [
            ...chosen.actions,
            {
              type: "play",
              card: "card:hosted-bot-sabotage",
              costs: [],
              targets: [],
              destinations: [],
              location: "p1:base",
              payAdditional: false,
            },
          ],
        };
      }
      return chosen;
    },
  };
});

import { createRiftboundAutomatedGameAdapter } from "./automated-adapter";
import { RIFTBOUND_AUTOMATED_PROFILE, RiftboundAutomatedServerEngine } from "./automated-engine";
import { firstLegalRiftboundHostedFallback } from "@tcg/riftbound-engine";

const context = { gameId: "riftbound-hosted-bot-fallback", sourceAuthority: "server" as const };

async function hostedEngine(): Promise<RiftboundAutomatedServerEngine> {
  const adapter = createRiftboundAutomatedGameAdapter(riftboundCatalog);
  const left = tournamentDecks["budapest-ornn"]!;
  const right = tournamentDecks["budapest-irelia"]!;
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
    seed: "hosted-bot-fallback-7",
    cardsMaps,
    firstTurnPlayerId: "bot_1",
    formatId: "standard",
    seriesContext: {
      version: 1,
      battlefieldsByOwnerId: { bot_1: left.battlefields[0]!, bot_2: right.battlefields[0]! },
    },
  };
  return (await adapter.createServerEngine!(input)) as RiftboundAutomatedServerEngine;
}

describe("Riftbound hosted bot fallback", () => {
  it(
    "commits the first-legal fallback and reports it when the chosen command is rejected",
    { timeout: 120_000 },
    async () => {
      sabotage.remaining = 1;
      const engine = await hostedEngine();
      const before = engine.getStateID();
      const actor = engine.getActivePlayerId();
      expect(actor).toBeDefined();
      const expectedFallback = firstLegalRiftboundHostedFallback(engine.getState());
      expect(expectedFallback).toBeDefined();

      const result = engine.takeAutomatedAction({}, context);

      expect(sabotage.remaining).toBe(0);
      const finalResult = result.finalResult;
      expect(finalResult.success).toBe(true);
      expect(result.strategyId).toBe("expert");
      expect(result.fallbackTaken).toBe("first-legal");
      expect(result.selectedCandidate?.family).toBe(expectedFallback!.family);
      if (finalResult.success) {
        expect(finalResult.acceptedMoveRecord?.actorId).toBe(actor);
        expect(finalResult.acceptedMoveRecord?.stateVersion).toBe(engine.getStateID());
      }
      // The rejected plan must not have left a partial command behind.
      expect(engine.getStateID()).toBe(before + 1);
      const followUp = engine.takeAutomatedAction({}, context);
      expect(followUp.finalResult.success).toBe(true);
      expect(followUp.fallbackTaken).toBeUndefined();
    },
  );

  it(
    "commits the first-legal fallback when the strategy itself throws",
    { timeout: 120_000 },
    async () => {
      sabotage.throwRemaining = 1;
      const engine = await hostedEngine();
      const before = engine.getStateID();
      const actor = engine.getActivePlayerId();
      expect(actor).toBeDefined();
      const expectedFallback = firstLegalRiftboundHostedFallback(engine.getState());
      expect(expectedFallback).toBeDefined();

      const result = engine.takeAutomatedAction({}, context);

      expect(sabotage.throwRemaining).toBe(0);
      const finalResult = result.finalResult;
      expect(finalResult.success).toBe(true);
      expect(result.strategyId).toBe("expert");
      expect(result.fallbackTaken).toBe("first-legal");
      expect(result.selectedCandidate?.family).toBe(expectedFallback!.family);
      if (finalResult.success) {
        expect(finalResult.acceptedMoveRecord?.actorId).toBe(actor);
        expect(finalResult.acceptedMoveRecord?.stateVersion).toBe(engine.getStateID());
      }
      expect(engine.getStateID()).toBe(before + 1);
    },
  );
});
