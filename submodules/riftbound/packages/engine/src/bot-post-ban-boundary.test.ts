import { expect, it } from "vitest";
import { reviewTurnBoundary } from "./bot-review-tactics.ts";
import { applyAction } from "./reducer.ts";
import { RiftboundTestEngine } from "./test-engine.ts";

it("compares turn-end plans across Targon's Peak and the opponent's Power Nexus hold", () => {
  const game = new RiftboundTestEngine(
    {
      p1: { board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-126-298", ready: false }] },
      p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:1" }] },
    },
    ["ogn-289-298", "sfd-214-221"],
  );
  game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:0");
  game.settle({ showdown: true });
  const stopped = reviewTurnBoundary(game.state, "p1", applyAction, true);
  expect(stopped?.turnPlayer).toBe("p2");
  expect(stopped?.phase).toBe("main");
  expect(stopped?.players.p2.points).toBe(1);
  expect(stopped?.cards[game.id("p1", "ogn-126-298", "board")]?.ready).toBe(true);
});

it.each([1, 2])("forecasts a winning hold with %i Power Nexus triggers", (count) => {
  const game = new RiftboundTestEngine(
    {
      p2: {
        points: 8 - count * 2,
        board: [
          { cardId: "ogn-219-298", location: "battlefield:0" },
          ...(count === 2 ? [{ cardId: "ogn-219-298", location: "battlefield:1" as const }] : []),
          ...Array.from({ length: count === 1 ? 3 : 8 }, () => ({ cardId: "ogn-042-298" })),
          ...(count === 1 ? [{ cardId: "sfd-t03" }] : []),
        ],
      },
    },
    ["sfd-214-221", "sfd-214-221"],
  );
  expect(reviewTurnBoundary(game.state, "p1", applyAction, true)?.winner).toBe("p2");
});
