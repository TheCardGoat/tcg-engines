import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields, resources, settle, fund } from "../testing/repeat.ts";

describe("Bonds of Strength", () => {
  it("Bonds of Strength requires two distinct friendly units in each execution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-151-221"],
          board: [
            ...resources(),
            { cardId: "ogn-219-298" },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-219-298" },
          ],
        },
      },
      fields,
    );
    const [a, b, c] = game.ids("p1", "ogn-219-298", "board");
    fund(game, "sfd-151-221", true);
    const action = {
      type: "play" as const,
      card: game.id("p1", "sfd-151-221"),
      repeat: [0],
      targets: [
        [a, b],
        [b, c],
      ],
    };
    game.playerOne.expectFailure({
      ...action,
      targets: [
        [a, a],
        [b, c],
      ],
    });
    game.act("p1", action);
    settle(game);
    expect([a, b, c].map((id) => might(game.state, game.state.cards[id]))).toEqual([5, 6, 5]);
  });
});
