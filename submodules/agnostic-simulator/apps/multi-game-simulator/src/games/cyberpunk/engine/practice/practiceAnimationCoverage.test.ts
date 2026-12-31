import { describe, expect, it } from "vite-plus/test";
import {
  AIPlayer,
  CyberpunkTestEngine,
  P1,
  createMockUnit,
  createPlayerId,
  defaultStrategy,
  greedyStrategy,
  randomStrategy,
  runAutoMatch,
} from "@tcg/cyberpunk-engine";
import { cyberpunkAnimationPlan } from "@tcg/cyberpunk-server-adapter/animation";

import {
  DEFAULT_BOT_PRACTICE_DECK_ID,
  DEFAULT_PLAYER_PRACTICE_DECK_ID,
  getPracticeCardCatalog,
  getPracticeDeckFixture,
} from "./deckFixtures";

describe("practice bot animation coverage", () => {
  // Animation coverage needs varied accepted actions, independent of which search
  // profile the Recommended alias selects. Keep full-game generation inexpensive;
  // exercise the production default separately below.
  it("publishes a visible plan for each accepted action across complete authored-deck games", () => {
    const playerDeck = getPracticeDeckFixture(DEFAULT_PLAYER_PRACTICE_DECK_ID);
    const botDeck = getPracticeDeckFixture(DEFAULT_BOT_PRACTICE_DECK_ID);
    if (!playerDeck || !botDeck) throw new Error("Missing practice decks");

    let actedCount = 0;
    for (const [seed, playerStrategy] of [
      ["practice-motion-0", greedyStrategy],
      ["practice-motion-1", randomStrategy],
      ["practice-motion-2", greedyStrategy],
    ] as const) {
      const match = runAutoMatch({
        players: [
          { id: createPlayerId("p1"), name: "You" },
          { id: createPlayerId("p2"), name: "Bot" },
        ],
        decks: [
          { ...playerDeck.deck, playerId: "p1" },
          { ...botDeck.deck, playerId: "p2" },
        ],
        strategies: [playerStrategy, greedyStrategy],
        catalog: getPracticeCardCatalog(),
        seed,
        maxSteps: 300,
      });
      expect(["winCondition", "deckOut", "concede"], `${seed}: ${match.reason}`).toContain(
        match.reason,
      );
      expect(match.automationConcessionApplied, seed).toBe(false);
      for (const entry of match.log) {
        if (entry.result.kind !== "acted" || !entry.result.result.success) continue;
        actedCount++;
        const plan = cyberpunkAnimationPlan(
          `${seed}:${entry.stepIndex}`,
          entry.result.result.animationScript,
        );
        expect(
          plan?.steps.length,
          `${seed} step ${entry.stepIndex}: ${entry.result.decision.move}`,
        ).toBeGreaterThan(0);
      }
    }
    expect(actedCount).toBeGreaterThan(100);
  });

  it("publishes a visible plan for an accepted production-default Expert action", () => {
    const unit = createMockUnit({ name: "Animation coverage unit", cost: 1, power: 4 });
    const game = CyberpunkTestEngine.createWithFixture(
      { hand: [unit], eddies: 3, deck: 10 },
      { deck: 10 },
    );
    const bot = new AIPlayer(game.getLocalEngine(), P1, defaultStrategy);
    const result = bot.step();
    expect(result).toMatchObject({
      kind: "acted",
      decision: {
        move: "playCard",
        diagnostics: { strategy: "expert-oracle" },
      },
      result: { success: true },
    });
    if (result.kind !== "acted" || !result.result.success) {
      throw new Error("Expected the default bot to execute its play");
    }
    expect(
      cyberpunkAnimationPlan("practice-motion-expert", result.result.animationScript)?.steps.length,
    ).toBeGreaterThan(0);
  });
});
