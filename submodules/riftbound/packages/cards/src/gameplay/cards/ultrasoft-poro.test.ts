import { describe, expect, it } from "vitest";

import { bird, id, setup, settle } from "../testing/unleashed-combat-utility.ts";

describe("Ultrasoft Poro", () => {
  it("Ultrasoft Poro exhausts at a battlefield to play two Birds at base", () => {
    const game = setup({
      board: [{ cardId: id(160), location: "battlefield:0" }, { cardId: id(160) }],
    });
    const [field, base] = game.ids("p1", id(160), "board");
    game.playerOne.expectFailure({ type: "activate", card: base, ability: 0 });
    game.playerOne.activate(field, 0);
    expect(game.state.cards[field].ready).toBe(false);
    settle(game);
    const birds = game.ids("p1", bird, "board");
    expect(birds).toHaveLength(2);
    for (const b of birds)
      expect(game.state.cards[b]).toMatchObject({ location: "p1:base", ready: false });
  });
});
