import { describe, expect, it } from "vitest";

import { card, gear, setup, settle, playUnit, choose } from "../testing/spiritforged-units.ts";

describe("Disarming Rake", () => {
  it.each([true, false])(
    "Disarming Rake may kill either player's gear, or decline (accept: %s)",
    (accept) => {
      const game = setup(
        { hand: [card(32)], board: [{ cardId: gear }] },
        { board: [{ cardId: "sfd-161-221" }] },
      );
      playUnit(game, 32);
      expect(
        game.attempt("p1", { type: "chooseTargets", targets: [[game.id("p1", gear)]] }).ok,
      ).toBe(true);
      const target = game.id("p2", "sfd-161-221");
      if (accept) choose(game, [[target]]);
      else {
        game.playerOne.chooseTargets([], { payCost: false });
        settle(game);
      }
      expect(game.state.cards[target].zone).toBe(accept ? "trash" : "board");
    },
  );
});
