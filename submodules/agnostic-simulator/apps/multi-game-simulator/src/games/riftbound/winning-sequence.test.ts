import { expect, it } from "vitest";
import { applyAction } from "@tcg/riftbound-engine";
import { advanceBotMatch, createBotMatch } from "./bot-match";
import { createReviewBot, REVIEW_SEARCH } from "./review-decision";
import { game35Actions, game35Config } from "./winning-sequence.fixture";

// The supported two-core CI runner needs over 30s for the bounded search sequence.
it("uses multiple plays and equipment to avoid game 035's losing hold", () => {
  let match = createBotMatch(game35Config.seed!, game35Config.players);
  for (const recorded of game35Actions)
    match = advanceBotMatch(match, recorded.action, match.cursor);
  const ended = applyAction(match.session.state, "p1", { type: "endTurn" });
  expect(ended.ok && ended.state.winner).toBe("p2");
  const decide = createReviewBot();
  for (let step = 0; step < 120 && !match.session.state.winner; step++) {
    const { action, decision } = decide(JSON.parse(JSON.stringify(match.session.state)));
    expect(decision.nodes).toBeLessThanOrEqual(REVIEW_SEARCH.maxNodes);
    match = advanceBotMatch(match, action, match.cursor);
  }
  expect(match.session.state.winner).toBe("p1");
  expect(match.session.state.turn).toBe(17);
  expect(match.session.state.cards["card:67"]?.zone).toBe("trash"); // opposing En Garde
  expect(match.session.state.cards["card:62"]?.zone).toBe("trash"); // opposing Defy
  expect(match.session.state.cards["card:22"]).toMatchObject({
    zone: "board",
    location: "battlefield:1",
  });
  for (const id of ["card:23", "card:38"])
    expect(match.session.state.cards[id]?.attachedTo?.id).toBe("card:22");
}, 90000);
