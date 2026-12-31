import { describe, expect, it } from "vitest";
import { keyword, might } from "../../../../engine/src/index.ts";
import { specialist, setup } from "../testing/vendetta-gear-counts.ts";

describe("grants Assault equal", () => {
  it("grants Assault equal to friendly gear without adding Might outside combat", () => {
    const g = setup(),
      id = g.id("p1", specialist, "board");
    expect(keyword(g.state, g.state.cards[id], "assault")).toBe(2);
    expect(might(g.state, g.state.cards[id])).toBe(3);
    g.playerOne.move([id], "battlefield:0");
    expect(might(g.state, g.state.cards[id])).toBe(5);
  });
});
