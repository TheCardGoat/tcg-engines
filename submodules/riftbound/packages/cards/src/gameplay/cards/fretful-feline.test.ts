import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";
import { cat, wallop, settle, setup } from "../testing/vendetta-ready-discard.ts";

describe("grants +2 only", () => {
  it("grants +2 only when Fretful Feline becomes ready and expires at turn end", () => {
    const g = setup(),
      id = g.id("p1", cat, "board");
    for (let i = 0; i < 2; i++) {
      g.energy("p1", 2);
      g.playerOne.play(g.id("p1", wallop, "hand"), { targets: [[id]] });
      settle(g);
      expect(might(g.state, g.state.cards[id])).toBe(7);
    }
    g.playerOne.endTurn();
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(5);
  });
});
