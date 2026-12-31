import { describe, expect, it } from "vitest";

import { tome, formula, setup, settle, empowerGear } from "../testing/disempower.ts";

describe("Tome", () => {
  it("Tome's Empower exhausts it without drawing", () => {
    const g = setup({ board: [{ cardId: tome }] }),
      id = g.id("p1", tome, "board");
    g.playerOne.activate(id, 0);
    settle(g);
    expect(g.state.cards[id]).toMatchObject({ empowered: true, ready: false });
    expect(g.state.players.p1.hand).toHaveLength(0);
  });
  it.each([
    [0, "exhaust"],
    ["exhaust", 0],
  ] as const)("Tome pays Disempower and exhaust in order %j", (...order) => {
    const g = setup({ board: [{ cardId: tome }, { cardId: formula }] }),
      id = g.id("p1", tome, "board");
    empowerGear(g, id);
    g.energy("p1", 1);
    g.playerOne.activate(id, 1, { costs: [[id]], costOrder: [...order] });
    expect(g.state.cards[id]).toMatchObject({ empowered: false, ready: false });
    expect(g.state.players.p1.hand).toHaveLength(0);
    settle(g);
    expect(g.state.players.p1.hand).toHaveLength(1);
    expect(g.state.players.p1.energy).toBe(0);
  });
});
