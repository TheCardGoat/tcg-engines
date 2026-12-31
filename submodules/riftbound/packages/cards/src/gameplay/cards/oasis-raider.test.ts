import { describe, expect, it } from "vitest";
import { might, keyword } from "../../../../engine/src/index.ts";
import { baccai, raider, setup, settle, begin } from "../testing/vendetta-rune-comparison.ts";

describe("permits battlefield-to-battlefield", () => {
  it("permits battlefield-to-battlefield movement and expires both bonuses at end of turn", () => {
    const g = setup(0);
    begin(g);
    const id = g.id("p1", raider, "board");
    g.playerOne.move([id], "battlefield:1");
    while (g.state.showdown) g.pass();
    settle(g);
    expect(g.state.cards[id].location).toBe("battlefield:1");
    g.playerOne.endTurn();
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(4);
    expect(keyword(g.state, g.state.cards[id], "ganking")).toBe(0);
    expect(might(g.state, g.state.cards[g.id("p1", baccai, "board")])).toBe(2);
  });
});
