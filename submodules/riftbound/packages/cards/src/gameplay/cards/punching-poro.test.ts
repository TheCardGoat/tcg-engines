import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";

import { poro, unit, setup, settle } from "../testing/empower.ts";

describe("pays Punching", () => {
  it("pays Punching Poro's discard before resolution without targeting itself", () => {
    const g = setup(poro, [unit]),
      id = g.id("p1", poro, "board"),
      discarded = g.id("p1", unit, "hand");
    g.playerOne.activate(id, 0, { costs: [[discarded]] });
    expect(g.state.cards[discarded].zone).toBe("trash");
    expect(g.state.chain[0]?.targets).toEqual([]);
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(3);
    expect(g.state.cards[id].ready).toBe(true);
  });
});
