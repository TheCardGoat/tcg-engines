import { expect, test } from "bun:test";
import { liloMakingAWish } from "@tcg/lorcana-cards/cards/001";
import { naniStageManager } from "@tcg/lorcana-cards/cards/011";
import { naniBotScryRegression } from "@tcg/lorcana-cards/fixture-catalog/regressions/nani-bot-scry";
import { createRegressionTestEngine } from "./create-regression-test-engine.js";

test("the bot resolves Nani's top-four choice instead of conceding", () => {
  const game = createRegressionTestEngine(naniBotScryRegression);
  try {
    expect(game.asPlayerOne().passTurn()).toBeSuccessfulCommand();
    expect(game.asPlayerTwo().playCard(naniStageManager)).toBeSuccessfulCommand();

    const result = game.asServer().takeAutomatedActionForCurrentActor();

    expect(result.selectedCandidate?.family).toBe("resolveBag");
    expect(result.finalResult.success).toBe(true);
    expect(result.fallbackTaken).not.toBe("concede");
    expect(game.asServer().getWinner()).toBeUndefined();
    expect(game.asPlayerTwo().getBagCount()).toBe(0);
    expect(game.asPlayerTwo().getPendingEffects()).toHaveLength(0);
    expect(game.asPlayerTwo().getCardZone(liloMakingAWish)).toBe("hand");
    expect(game.asPlayerTwo().getZonesCardCount()).toMatchObject({ hand: 2, deck: 8, play: 1 });
  } finally {
    game.dispose();
  }
});
