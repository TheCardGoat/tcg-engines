import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, keyword } from "../../../../engine/src/index.ts";

import { fields, resources } from "../testing/choices.ts";

describe("Udyr", () => {
  it("Udyr cannot repeat a mode this turn even after obtaining a fresh buff", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "ogn-257-298",
          board: [...resources(), { cardId: "ogn-157-298", buff: 1, ready: false }],
        },
      },
      fields,
    );
    const udyr = game.id("p1", "ogn-157-298"),
      legend = game.id("p1", "ogn-257-298");
    game.playerOne.activate(udyr, 2, { costs: [[udyr]] });
    game.resolveChain();
    expect(game.state.cards[udyr]).toMatchObject({ ready: true, buff: 0 });
    game.energy("p1", 1);
    game.playerOne.activate(legend, 0, { targets: [[udyr]] });
    game.resolveChain();
    game.playerOne.expectFailure({ type: "activate", card: udyr, ability: 2, costs: [[udyr]] });
    expect(game.state.cards[udyr].buff).toBe(1);
    game.playerOne.activate(udyr, 3, { costs: [[udyr]] });
    game.resolveChain();
    expect(keyword(game.state, game.state.cards[udyr], "ganking")).toBe(1);
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.energy("p1", 1);
    game.playerOne.activate(legend, 0, { targets: [[udyr]] });
    game.resolveChain();
    game.playerOne.activate(udyr, 2, { costs: [[udyr]] });
    game.resolveChain();
    expect(game.state.cards[udyr].buff).toBe(0);
  });
});
