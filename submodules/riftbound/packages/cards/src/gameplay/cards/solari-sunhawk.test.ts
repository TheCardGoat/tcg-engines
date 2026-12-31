import { expectEmpoweredKeyword } from "../testing/empowered-keywords.ts";
import { describe, expect, it } from "vitest";
import { might, keyword } from "../../../../engine/src/index.ts";

import { sunhawk, setup, activate } from "../testing/vendetta-empower-batch.ts";

describe("Sunhawk gains", () => {
  it("Sunhawk gains +1 Might and Deflect 2", () => {
    const g = setup({ board: [{ cardId: sunhawk }] }),
      id = g.id("p1", sunhawk, "board");
    expect(keyword(g.state, g.state.cards[id], "deflect")).toBe(0);
    activate(g, sunhawk, 2);
    expect(might(g.state, g.state.cards[id])).toBe(4);
    expect(keyword(g.state, g.state.cards[id], "deflect")).toBe(2);
  });
  it("uses empowered deflect in play", () =>
    expectEmpoweredKeyword("ven-122-166", 2, [], "deflect", 2));
});
