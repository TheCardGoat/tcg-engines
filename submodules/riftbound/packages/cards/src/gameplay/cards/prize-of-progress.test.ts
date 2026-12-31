import { describe, expect, it } from "vitest";

import {
  prize,
  unit,
  heart,
  setup,
  settle,
  power,
} from "../testing/spiritforged-event-triggers.ts";

describe("waits for", () => {
  it("waits for resolution, then puts a separate Might trigger on the chain", () => {
    const game = setup({ board: [{ cardId: prize }, { cardId: heart }, { cardId: unit }] });
    const target = game.id("p1", unit, "board");
    game.playerOne.activate(game.id("p1", heart), 0, { targets: [[target]] });
    expect(power(game)).toBe(3);
    expect(game.state.chain).toHaveLength(1);
    game.pass();
    game.pass();
    expect(power(game, target)).toBe(7);
    expect(power(game)).toBe(3);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0].source.cardId).toBe(prize);
    settle(game);
    expect(power(game)).toBe(4);
    game.playerOne.endTurn();
    settle(game);
    expect(power(game)).toBe(3);
  });
});
