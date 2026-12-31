import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";
import { mesmerize, unit, setup, settle, fund } from "../testing/vendetta-mind-effects.ts";

describe("returns a friendly unit", () => {
  it("returns a friendly unit to hand", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    fund(g, 1);
    g.playerOne.play(g.id("p1", mesmerize, "hand"), { modes: [0], targets: [[id]] });
    settle(g);
    expect(g.state.cards[id].zone).toBe("hand");
  });
  it("reduces enemy Might only until the turn ends", () => {
    const g = setup(),
      id = g.id("p2", unit, "board");
    fund(g, 1);
    g.playerOne.play(g.id("p1", mesmerize, "hand"), { modes: [1], targets: [[id]] });
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(2);
    g.playerOne.endTurn();
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(4);
  });
});
