import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, suggestedActions, applyAction } from "./index.ts";
import { keyword } from "./queries.ts";
const sandspinner = "ven-001-166",
  mother = "ven-032-166",
  rune = "ogn-007-298";
function setup(card: string, count: number) {
  return new RiftboundTestEngine(
    {
      p1: { board: [{ cardId: card }, ...Array.from({ length: count }, () => ({ cardId: rune }))] },
      p2: { board: Array.from({ length: 8 }, () => ({ cardId: rune })) },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

describe("Empower rune discounts", () => {
  it.each([0, 4, 5, 8])(
    "Sandspinner costs the correct amount with %i controlled runes",
    (count) => {
      const cost = count <= 4 ? 2 : 5,
        initial = Math.max(cost, count),
        g = setup(sandspinner, initial);
      const id = g.id("p1", sandspinner, "board");
      g.playerOne.energy(cost);
      for (let i = count; i < initial; i++) g.playerOne.power(rune);
      const action = { type: "activate" as const, card: id, ability: 0 };
      expect(
        Array.from(suggestedActions(g.state, "p1")).some(
          (a) => a.type === "activate" && a.card === id,
        ),
      ).toBe(true);
      g.act("p1", action);
      g.settle({ triggerOrder: "listed" });
      expect(g.playerOne.state.energy).toBe(0);
      expect(keyword(g.state, g.card(id), "deflect")).toBe(1);
      expect(keyword(g.state, g.card(id), "assault")).toBe(2);
      expect(g.might(id)).toBe(6);
    },
  );
  it.each([0, 1, 6, 11, 12, 13])(
    "Mother's cost floors at zero with %i controlled runes",
    (count) => {
      const cost = Math.max(0, 12 - count),
        initial = Math.max(count, cost),
        g = setup(mother, initial),
        id = g.id("p1", mother, "board");
      if (cost) g.playerOne.energy(cost);
      for (let i = count; i < initial; i++) g.playerOne.power(rune);
      g.playerOne.activate(id, 0);
      g.settle({ triggerOrder: "listed" });
      expect(g.playerOne.state.energy).toBe(0);
      expect(g.might(id)).toBe(6);
      expect(g.card(id).empowered).toBe(true);
    },
  );
  it("recalculates Sandspinner after recycling the fifth rune, including exhausted runes", () => {
    const g = setup(sandspinner, 5),
      id = g.id("p1", sandspinner, "board"),
      action = { type: "activate" as const, card: id, ability: 0 };
    g.playerOne.energy(2);
    const before = g.state;
    g.playerOne.expectFailure(action);
    expect(g.state).toEqual(before);
    g.playerOne.power(rune);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("does not count enemy runes toward Mother's discount", () => {
    const g = setup(mother, 6),
      id = g.id("p1", mother, "board");
    g.playerOne.energy(5);
    g.playerOne.expectFailure({ type: "activate", card: id, ability: 0 });
    g.playerOne.energy(1);
    g.playerOne.activate(id, 0);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.energy).toBe(0);
  });
});
