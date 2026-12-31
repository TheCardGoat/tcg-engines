import { describe, expect, it } from "vitest";

import { unit, id, setup, choose } from "../testing/unleashed-combat-utility.ts";

describe("Sinister Poro", () => {
  for (const pay of [false, true])
    it(`Sinister Poro's attack move is ${pay ? "paid" : "declined"}`, () => {
      const game = setup(
        { board: [{ cardId: id(137) }] },
        { board: [{ cardId: unit, location: "battlefield:0" }] },
      );
      game.energy("p1", 1);
      const enemy = game.id("p2", unit, "board");
      game.playerOne.move([game.id("p1", id(137))], "battlefield:0");
      choose(game, pay ? [[enemy]] : [], pay);
      expect(game.state.cards[enemy].location).toBe(pay ? "p2:base" : "battlefield:0");
    });
});
