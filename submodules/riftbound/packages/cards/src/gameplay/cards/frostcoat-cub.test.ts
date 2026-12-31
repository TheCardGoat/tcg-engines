import { describe, expect, it } from "vitest";

import { effectiveMight } from "../../../../engine/src/index.ts";

import { card, setup, playUnit, choose } from "../testing/spiritforged-units.ts";

describe("Frostcoat Cub", () => {
  it("Frostcoat Cub applies a signed -2 modifier without a Might floor", () => {
    const game = setup({ hand: [card(67)] }, { board: [{ cardId: "ogn-271-298" }] });
    playUnit(game, 67, true);
    const target = game.id("p2", "ogn-271-298");
    choose(game, [[target]]);
    expect(effectiveMight(game.state, game.state.cards[target])).toBe(-1);
    expect(game.state.cards[target].zone).toBe("board");
    game.playerOne.endTurn();
    expect(effectiveMight(game.state, game.state.cards[target])).toBe(1);
  });
});
