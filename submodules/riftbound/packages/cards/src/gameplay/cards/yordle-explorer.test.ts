import { describe, expect, it } from "vitest";

import {
  explorer,
  unit,
  hunter,
  lee,
  setup,
  settle,
  drawCount,
} from "../testing/spiritforged-event-triggers.ts";

describe("draws for a two-Power", () => {
  it("draws for a two-Power unit even when buffs paid all its Power", () => {
    const game = setup({
      hand: [hunter],
      board: [{ cardId: explorer }, { cardId: unit, buff: 1 }, { cardId: lee, buff: 1 }],
    });
    game.energy("p1", 3);
    game.playerOne.play(game.id("p1", hunter), {
      costs: [[game.id("p1", unit, "board"), game.id("p1", lee)]],
    });
    expect(drawCount(game)).toBe(0);
    settle(game);
    expect(drawCount(game)).toBe(1);
  });
});
