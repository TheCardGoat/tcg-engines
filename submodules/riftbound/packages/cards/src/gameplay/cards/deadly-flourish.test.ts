import { describe, expect, it } from "vitest";

import { hit, small, big, setup, start, cast } from "../testing/smite-lotus.ts";

describe("Deadly Flourish", () => {
  const flourish = "unl-073-219",
    gold = "unl-t05";
  it("rewards its own lethal damage with one exhausted Gold", () => {
    const game = setup({ hand: [flourish] }, { board: [{ cardId: small }] });
    const target = game.id("p2", small);
    cast(game, flourish, target);
    expect(game.state.cards[target].zone).toBe("trash");
    const tokens = game.ids("p1", gold, "board");
    expect(tokens).toHaveLength(1);
    expect(game.state.cards[tokens[0]]).toMatchObject({ location: "p1:base", ready: false });
    expect(game.state.delayedTriggers ?? []).toEqual([]);
  });
  it("waits for a surviving enemy to die later this turn, even to its own controller's spell", () => {
    const game = setup(
      { hand: [flourish, hit] },
      { hand: ["unl-066-219"], board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p2", big);
    cast(game, flourish, target);
    expect(game.ids("p1", gold, "board")).toHaveLength(0);
    start(game, hit, target);
    cast(game, "unl-066-219", target, "p2");
    expect(game.state.cards[target].zone).toBe("trash");
    expect(game.ids("p1", gold, "board")).toHaveLength(1);
    expect(game.ids("p2", gold, "board")).toHaveLength(0);
  });
});
