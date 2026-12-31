import { describe, expect, it } from "vitest";
import { setup, play, soldier } from "../testing/xp-level.ts";
describe("Bandle Soldier", () => {
  for (const xp of [2, 3])
    it(`enters with correct readiness at ${xp} XP`, () => {
      const game = setup({ xp, hand: [soldier] });
      play(game, soldier);
      expect(game.state.cards[game.id("p1", soldier)].ready).toBe(xp === 3);
    });
});
