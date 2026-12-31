import { describe, expect, it } from "vitest";

import { card, setup, playUnit } from "../testing/spiritforged-units.ts";

describe("Eager Drakehound", () => {
  it("Eager Drakehound enters ready and can immediately move", () => {
    const game = setup({ hand: [card(6)] });
    const id = playUnit(game, 6);
    expect(game.state.cards[id].ready).toBe(true);
    game.playerOne.move([id], "battlefield:0");
    expect(game.state.cards[id].location).toBe("battlefield:0");
  });
});
