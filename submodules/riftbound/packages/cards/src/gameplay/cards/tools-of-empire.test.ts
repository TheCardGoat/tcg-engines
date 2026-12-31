import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";

import { tools, unit, setup, settle, activate } from "../testing/vendetta-empower-batch.ts";

describe("tools-of-empire", () => {
  it.each([false, true])("Tools can strengthen an enemy unit, empowered=%s", (active) => {
    const g = setup({ board: [{ cardId: tools }] }, { board: [{ cardId: unit }] }),
      id = g.id("p1", tools, "board"),
      target = g.id("p2", unit, "board");
    if (active) activate(g, tools, 2);
    g.playerOne.activate(id, 1, { targets: [[target]] });
    settle(g);
    expect(g.state.cards[id].ready).toBe(false);
    expect(might(g.state, g.state.cards[target])).toBe(active ? 8 : 6);
    g.playerOne.endTurn();
    settle(g);
    expect(might(g.state, g.state.cards[target])).toBe(4);
  });
});
