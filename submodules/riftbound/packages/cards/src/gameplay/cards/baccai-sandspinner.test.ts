import { expectEmpoweredKeyword } from "../testing/empowered-keywords.ts";
import { describe, expect, it } from "vitest";
import { applyAction } from "../../../../engine/src/index.ts";

import { sandspinner, rune, setup, settle } from "../testing/empower-discounts.ts";

describe("recalculates Sandspinner", () => {
  it("recalculates Sandspinner after recycling the fifth rune, including exhausted runes", () => {
    const g = setup(sandspinner, 5),
      id = g.id("p1", sandspinner, "board"),
      action = { type: "activate" as const, card: id, ability: 0 };
    g.energy("p1", 2);
    const before = g.state;
    g.playerOne.expectFailure(action);
    expect(g.state).toEqual(before);
    g.power("p1", rune);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.players.p1.energy).toBe(0);
  });
  it("uses empowered deflect in play", () =>
    expectEmpoweredKeyword("ven-001-166", 5, [], "deflect", 1));
  it("uses empowered assault in play", () =>
    expectEmpoweredKeyword("ven-001-166", 5, [], "assault", 2));
});
