import { expect, it } from "vitest";
import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import { createReviewBot, decideReviewBot, REVIEW_SEARCH } from "./review-decision";
import { createBotMatch, advanceBotMatch } from "./bot-match";

it("plays a legal opening without recycling all its runes for unused Power", () => {
  let match = createBotMatch(17);
  for (let i = 0; i < 8; i++) {
    const decision = decideReviewBot(match.session.state);
    expect(decision.decision.nodes).toBeLessThanOrEqual(REVIEW_SEARCH.maxNodes);
    expect(decision.decision.durationMs).toBeGreaterThanOrEqual(0);
    expect(decision.action).not.toMatchObject({ type: "rune", mode: "power" });
    match = advanceBotMatch(match, decision.action, match.session.revision);
  }
  expect(match.session.state.turn).toBeGreaterThan(1);
}, 15000);

it("reports the search limits used for Ornn's development and a threatened hold", () => {
  const decide = createReviewBot();
  const limits = (enemyPoints: number) =>
    decide(
      new RiftboundTestEngine({
        p1: { legend: "sfd-189-221" },
        p2: { points: enemyPoints },
      }).state,
    ).decision.limits;
  expect(limits(0)).toMatchObject({ maxNodes: 40, reviewSafety: false });
  expect(limits(7)).toMatchObject({ maxNodes: 768, reviewSafety: true });
});
