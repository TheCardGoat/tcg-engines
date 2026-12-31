import { describe, expect, it } from "vitest";

import { small, unit, id, setup, end, choose } from "../testing/unleashed-combat-utility.ts";

describe("Unleashed legend triggers", () => {
  for (const pay of [false, true])
    it(`Gloomist ${pay ? "exhausts to draw" : "may decline its hold trigger"}`, () => {
      const game = setup({
        legend: id(193),
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: small, location: "battlefield:0" },
        ],
      });
      end(game);
      end(game);
      const count = game.state.players.p1.hand.length;
      choose(game, [], pay);
      expect(game.state.players.p1.hand.length - count).toBe(pay ? 2 : 1);
      expect(game.state.cards[game.id("p1", id(193))].ready).toBe(!pay);
    });
});
