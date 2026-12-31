import { describe, expect, it } from "vitest";

import {
  corina,
  recruit,
  runes,
  setup,
  settle,
  fund,
  move,
} from "../testing/spiritforged-movement.ts";

describe("pays Accelerate on", () => {
  it("pays Accelerate on play, then makes three exhausted Recruits on moving to a battlefield", () => {
    const game = setup({ hand: [corina] });
    fund(game, corina);
    game.energy("p1", 1);
    game.power("p1", runes.order);
    game.playerOne.play(game.id("p1", corina), { accelerate: true });
    settle(game);
    const id = game.id("p1", corina);
    expect(game.state.cards[id].ready).toBe(true);
    expect(game.ids("p1", recruit)).toHaveLength(0);
    move(game, id);
    const tokens = game.ids("p1", recruit, "board");
    expect(tokens).toHaveLength(3);
    expect(
      tokens.every(
        (id) => game.state.cards[id].location === "battlefield:0" && !game.state.cards[id].ready,
      ),
    ).toBe(true);
  });
});
