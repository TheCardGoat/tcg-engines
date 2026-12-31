import { describe, expect, it } from "vitest";

import { expectDeflectPayment } from "../testing/keywords.ts";
import { poppy, setup, cast } from "../testing/xp-abilities.ts";

describe("Poppy, Paragon", () => {
  it("requires an opponent to pay for Deflect", () => {
    expectDeflectPayment(poppy);
  });
  for (const points of [4, 5, 7])
    it(`checks opponent score ${points} at its play event`, () => {
      const game = setup({ hand: [poppy] }, { points });
      cast(game, poppy);
      const id = game.id("p1", poppy);
      expect(game.state.cards[id].ready).toBe(points >= 5);
      expect(game.state.players.p1.xp ?? 0).toBe(points >= 5 ? 3 : 0);
    });
});
