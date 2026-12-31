import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might, keyword } from "../../../../engine/src/index.ts";

import { fields, resources, fund } from "../testing/linked-effects.ts";

describe("Last Stand", () => {
  it("Last Stand's Might boost expires at turn end while Temporary survives until the next beginning", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-069-298"],
          board: [...resources(), { cardId: "ogn-219-298", buff: 1 }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    fund(game, "ogn-069-298");
    game.playerOne.play(game.id("p1", "ogn-069-298"), { targets: [[unit]] });
    game.resolveChain();
    expect(might(game.state, game.state.cards[unit])).toBe(10);
    game.playerOne.endTurn();
    expect(might(game.state, game.state.cards[unit])).toBe(5);
    expect(keyword(game.state, game.state.cards[unit], "temporary")).toBe(1);
    game.playerTwo.endTurn();
    expect(game.state.cards[unit].zone).toBe("board");
    game.resolveChain();
    expect(game.state.cards[unit].zone).toBe("trash");
  });
});
