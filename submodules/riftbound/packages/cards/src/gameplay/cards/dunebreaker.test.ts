import { describe, expect, it } from "vitest";

import { card, unit, setup, settle, playUnit } from "../testing/spiritforged-units.ts";

describe("Dunebreaker", () => {
  it.each([0, 1, 2, 3])(
    "Dunebreaker checks the %i remaining cards after leaving hand",
    (remaining) => {
      const game = setup({ hand: [card(27), ...Array<string>(remaining).fill(unit)] });
      const id = playUnit(game, 27);
      expect(game.state.players.p1.hand).toHaveLength(remaining);
      expect(game.state.cards[id].ready).toBe(remaining <= 2);
    },
  );
  it("Dunebreaker draws two when holding, in addition to the turn's draw", () => {
    const game = setup({ board: [{ cardId: card(27), location: "battlefield:0" }] });
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(3);
    expect(
      game.state.events.filter((e) => e.type === "draw" && e.player === "p1").map((e) => e.amount),
    ).toEqual([1, 1, 1]);
  });
});
