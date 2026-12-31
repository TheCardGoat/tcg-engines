import { expect, it } from "vitest";
import { createBotMatch, advanceBotMatch } from "./bot-match";
import { createReviewBot, decideReviewBot, REVIEW_SEARCH } from "./review-decision";
import { RiftboundTestEngine, suggestedActions, type Action } from "@tcg/riftbound-engine";

it("still generates and spends Power to play Garen", () => {
  const garen = "ogs-007-024";
  const game = new RiftboundTestEngine({
    p1: {
      hand: [garen],
      board: Array.from({ length: 7 }, () => ({ cardId: "ogn-126-298" })),
    },
  });
  let generatedPower = false;
  for (let step = 0; step < 12 && game.playerOne.state.hand.length; step++) {
    const { action } = decideReviewBot(game.state);
    generatedPower ||= action.type === "rune" && action.mode === "power";
    expect(action.type).not.toBe("endTurn");
    game.act("p1", action);
  }
  expect(generatedPower).toBe(true);
  expect(game.playerOne.card(garen, "board").location).toBe("p1:base");
  expect(Object.values(game.playerOne.state.power).reduce((sum, value) => sum + value, 0)).toBe(0);
});
