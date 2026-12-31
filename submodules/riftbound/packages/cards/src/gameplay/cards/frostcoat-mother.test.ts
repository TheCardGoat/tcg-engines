import { describe, expect, it } from "vitest";

import { mother, setup, settle } from "../testing/empower-discounts.ts";

describe("does not count enemy runes", () => {
  it("does not count enemy runes toward Mother's discount", () => {
    const g = setup(mother, 6),
      id = g.id("p1", mother, "board");
    g.energy("p1", 5);
    g.playerOne.expectFailure({ type: "activate", card: id, ability: 0 });
    g.energy("p1", 1);
    g.playerOne.activate(id, 0);
    settle(g);
    expect(g.state.players.p1.energy).toBe(0);
  });
});
