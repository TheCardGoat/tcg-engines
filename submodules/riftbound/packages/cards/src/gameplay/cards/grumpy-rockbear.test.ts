import { expectEmpoweredKeyword } from "../testing/empowered-keywords.ts";
import { describe, expect, it } from "vitest";
import { might, keyword } from "../../../../engine/src/index.ts";

import { rockbear, setup, empower } from "../testing/empower-triggers.ts";

describe("Rockbear empowers", () => {
  it("Rockbear empowers for zero with twelve runes", () => {
    const g = setup({ board: [{ cardId: rockbear }] }),
      id = g.id("p1", rockbear, "board");
    empower(g, rockbear, 0);
    expect(keyword(g.state, g.state.cards[id], "shield")).toBe(3);
    expect(keyword(g.state, g.state.cards[id], "deflect")).toBe(1);
    expect(might(g.state, g.state.cards[id])).toBe(4);
  });
  it("uses empowered deflect in play", () =>
    expectEmpoweredKeyword("ven-050-166", 0, [], "deflect", 1));
  it("uses empowered shield in play", () =>
    expectEmpoweredKeyword("ven-050-166", 0, [], "shield", 3));
});
