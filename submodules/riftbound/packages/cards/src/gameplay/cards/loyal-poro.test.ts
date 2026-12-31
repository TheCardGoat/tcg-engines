import { describe, expect, it } from "vitest";

import { poro, unit, kill, setup, play, draws } from "../testing/beginning-death-excess.ts";

describe("Loyal Poro", () => {
  for (const location of ["p1:base", "battlefield:0"] as const)
    it(`Loyal Poro draws with a friendly unit at ${location}`, () => {
      const game = setup({
        hand: [kill],
        board: [
          { cardId: poro, location },
          { cardId: unit, location },
        ],
      });
      play(game, kill, [[game.id("p1", poro)]]);
      expect(draws(game)).toBe(1);
    });
});
