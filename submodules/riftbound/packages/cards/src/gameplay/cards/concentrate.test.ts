import { describe, expect, it } from "vitest";

import { concentrate, setup, play } from "../testing/level-abilities.ts";

describe("Concentrate", () => {
  for (const [xp, cost] of [
    [5, 5],
    [6, 3],
    [10, 3],
    [11, 1],
  ])
    it(`Concentrate uses its highest qualifying tier at ${xp} XP`, () => {
      const game = setup({ xp, hand: [concentrate] });
      const before = game.state.players.p1;
      play(game, concentrate);
      expect(game.state.players.p1.energy).toBe(before.energy - cost);
      expect(game.state.players.p1.hand).toHaveLength(2);
      expect(game.state.players.p1.deck).toHaveLength(before.deck.length - 2);
    });
});
