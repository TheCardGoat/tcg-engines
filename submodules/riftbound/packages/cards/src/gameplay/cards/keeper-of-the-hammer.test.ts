import { describe, expect, it } from "vitest";

import { gromp, keeper, setup, settle, nextTurn } from "../testing/xp-level.ts";

describe("Keeper gains XP", () => {
  it("Keeper gains XP on hold independently from its unit's Hunt", () => {
    const game = setup({ legend: keeper, board: [{ cardId: gromp, location: "battlefield:0" }] });
    nextTurn(game);
    nextTurn(game);
    expect(game.state.players.p1.xp).toBe(4);
  });
  it("spends XP and exhausts to draw", () => {
    const game = setup({ xp: 3, legend: keeper });
    const legend = game.id("p1", keeper),
      before = game.state.players.p1.hand.length;
    game.playerOne.activate(legend, 0);
    settle(game);
    expect(game.state.players.p1.xp).toBe(0);
    expect(game.state.cards[legend].ready).toBe(false);
    expect(game.state.players.p1.hand).toHaveLength(before + 1);
  });
});
