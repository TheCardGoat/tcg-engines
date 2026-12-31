import { describe, expect, it } from "vitest";

import { pup, unit, setup, settle, move, choose } from "../testing/spiritforged-movement.ts";

describe("triggers once for multiple", () => {
  it("triggers once for multiple defenders and does not retrigger when it joins", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      {
        board: [
          { cardId: pup, ready: false },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    const id = game.id("p2", pup);
    move(game, game.id("p1", unit, "board"));
    choose(game, [], "p2");
    settle(game);
    expect(game.state.cards[id]).toMatchObject({
      location: "battlefield:0",
      ready: false,
      movesThisTurn: 1,
    });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
});
