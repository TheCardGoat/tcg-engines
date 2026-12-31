import { expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { findReviewHoldDefense } from "./bot-review-hold-defense.ts";
import { evaluateRiftbound } from "./bot.ts";
import { applyAction } from "./reducer.ts";
import { RiftboundTestEngine } from "./test-engine.ts";

it("keeps a funded combat response, but makes no defense claim when the probe is interrupted", () => {
  const mate = getGameplayCard("ogn-132-298");
  const soldier = getGameplayCard("token:sand-soldier");
  const discipline = getGameplayCard("ogn-058-298");
  const heron = getGameplayCard("ven-044-166");
  const flip = getGameplayCard("ven-140-166");
  const calm = getGameplayCard("ogn-042-298");
  const game = new RiftboundTestEngine(
    {
      p1: {
        points: 7,
        legend: getGameplayCard("ogs-019-024"),
        hand: [discipline],
        deck: [mate],
        board: [
          { cardId: mate, location: "battlefield:0" },
          { cardId: soldier, location: "battlefield:0" },
          { cardId: calm },
          { cardId: calm },
        ],
      },
      p2: {
        points: 6,
        hand: [flip],
        deck: [heron],
        board: [{ cardId: heron, location: "battlefield:1" }, { cardId: calm }, { cardId: calm }],
      },
    },
    ["sfd-207-221", "ogn-287-298"],
  );
  const before = game.state;
  let commands = 0;
  const defense = findReviewHoldDefense(
    before,
    "p1",
    (state, player, action) => {
      commands++;
      return applyAction(state, player, action);
    },
    (state) => evaluateRiftbound(state, "p1"),
  );
  expect(defense?.path[0]?.action).toEqual({ type: "endTurn" });
  expect(commands).toBeGreaterThan(20);
  let remaining = Math.floor(commands / 2);
  const interrupted = findReviewHoldDefense(
    before,
    "p1",
    (state, player, action) => (remaining-- > 0 ? applyAction(state, player, action) : null),
    (state) => evaluateRiftbound(state, "p1"),
  );
  expect(interrupted).toBeUndefined();
  expect(game.state).toEqual(before);
});
