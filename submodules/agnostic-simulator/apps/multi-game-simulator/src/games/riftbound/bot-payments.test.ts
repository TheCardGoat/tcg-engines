import { expect, it } from "vitest";
import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import {
  advanceBotMatch,
  advanceBotPayment,
  createBotMatch,
  presentedBotFrame,
  seekBotMatch,
  type BotMatch,
} from "./bot-match";
import { decideRiftboundExpertBot } from "./practice";
import { createReviewBot, REVIEW_SEARCH } from "./review-decision";

function paymentPosition(): BotMatch {
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["ogs-007-024"],
      board: Array.from({ length: 7 }, () => ({ cardId: "ogn-126-298" })),
    },
  });
  const state = game.state;
  const match = createBotMatch(17);
  return {
    ...match,
    session: { ...match.session, state },
    frames: [{ state, events: [], label: "Arranged payment position" }],
  };
}

it("groups a paid play while retaining each native action and frame", () => {
  const before = paymentPosition();
  const grouped = createReviewBot({ groupPayments: true })(before.session.state);
  expect(grouped.decision.nodes).toBeLessThanOrEqual(REVIEW_SEARCH.maxNodes);
  const actions = grouped.actions!;
  expect(actions.length).toBeGreaterThan(1);
  expect(actions.slice(0, -1).every((action) => action.type === "rune")).toBe(true);
  expect(actions.at(-1)?.type).toBe("play");
  const after = advanceBotPayment(before, actions, before.cursor);
  let individual = before;
  for (const action of actions) individual = advanceBotMatch(individual, action, individual.cursor);
  expect(after.session).toEqual(individual.session);
  expect(after.frames).toEqual(individual.frames);
  expect(after.presentationFrom).toBe(before.cursor);
  expect(presentedBotFrame(after).events.some((event) => event.type === "played")).toBe(true);
  expect(seekBotMatch(after, after.cursor - 1).presentationFrom).toBeUndefined();
});

it("rejects unrelated or invalid payment batches without changing the position", () => {
  const before = paymentPosition();
  const original = structuredClone(before);
  const card = before.session.state.players.p1.hand[0]!;
  expect(() =>
    advanceBotPayment(before, [{ type: "endTurn" }, { type: "play", card }], before.cursor),
  ).toThrow("grouped payment");
  expect(() =>
    advanceBotPayment(
      before,
      [
        { type: "rune", card: "missing", mode: "energy" },
        { type: "play", card },
      ],
      before.cursor,
    ),
  ).toThrow();
  expect(before).toEqual(original);
});

it("bot practice automatically groups rune funding with its paid play", () => {
  const before = paymentPosition();
  const actions = decideRiftboundExpertBot(before.session.state);
  expect(Array.isArray(actions)).toBe(true);
  if ("type" in actions) throw new Error("Expected automatic payment");
  expect(actions.length).toBeGreaterThan(1);
  expect(actions.slice(0, -1).every((action) => action.type === "rune")).toBe(true);
  expect(actions.at(-1)?.type).toBe("play");
  const after = advanceBotPayment(before, actions, before.cursor);
  let individual = before;
  for (const action of actions) individual = advanceBotMatch(individual, action, individual.cursor);
  expect(after.session).toEqual(individual.session);
  expect(after.presentationFrom).toBe(before.cursor);
});
