import { describe, expect, it } from "vitest";

import { ivern, cat, dog, poro, setup, settle, play } from "../testing/chosen-tags.ts";

describe("scores on conquer", () => {
  it("scores on conquer with its own chosen tag completing the collection across locations", () => {
    const game = setup({
        hand: [ivern],
        board: [{ cardId: cat }, { cardId: dog }, { cardId: poro }],
      }),
      id = play(game, ivern, "Bird");
    game.playerOne.endTurn();
    settle(game, true);
    game.playerTwo.endTurn();
    settle(game, true);
    game.playerOne.move([id], "battlefield:0");
    settle(game, true);
    expect(game.state.players.p1.points).toBe(2);
    game.playerOne.endTurn();
    settle(game, true);
    game.playerTwo.endTurn();
    settle(game, true);
    expect(game.state.players.p1.points).toBe(4);
  });
});
