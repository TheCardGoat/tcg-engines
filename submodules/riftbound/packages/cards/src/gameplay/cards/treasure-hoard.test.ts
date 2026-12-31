import { describe, expect, it } from "vitest";

import { card, unit, setup, accept, conquer } from "../testing/spiritforged-utility.ts";

describe("Treasure Hoard", () => {
  it("Treasure Hoard pays Energy on conquer and plays exhausted Gold at base", () => {
    const game = setup({ board: [{ cardId: unit }] }, {}, card(220));
    game.energy("p1", 1);
    conquer(game);
    accept(game);
    expect(game.state.cards[game.id("p1", "sfd-t03")]).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.state.players.p1.energy).toBe(0);
  });
});
