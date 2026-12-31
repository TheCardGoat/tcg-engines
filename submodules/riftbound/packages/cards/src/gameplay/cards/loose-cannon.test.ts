import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, fund, settle } from "../testing/triggers.ts";

describe("Loose Cannon", () => {
  it.each([0, 1, 2])("draws at Beginning only with at most one card in hand (%i)", (count) => {
    const game = new RiftboundTestEngine(
      { p1: { hand: Array(count).fill("ogn-219-298"), legend: "ogn-251-298" } },
      fields,
    );
    const before = game.state.players.p1.deck.length;
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    settle(game);
    expect(game.state.players.p1.deck).toHaveLength(before - (count <= 1 ? 2 : 1));
  });
  it("Loose Cannon checks hand size during resolution after a reaction draws cards", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-048-298"],
          board: [...resources(), { cardId: "ogn-219-298" }],
          legend: "ogn-251-298",
        },
      },
      fields,
    );
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    const before = game.state.players.p1.deck.length;
    fund(game, "ogn-048-298");
    game.playerOne.play(game.id("p1", "ogn-048-298"), {
      costs: [[game.id("p1", "ogn-219-298", "board")]],
    });
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(3); // Two from the reaction, one normal turn draw.
    expect(game.state.players.p1.deck).toHaveLength(before - 3);
  });
});
