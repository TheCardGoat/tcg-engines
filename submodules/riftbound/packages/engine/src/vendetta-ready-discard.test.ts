import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
const sky = "ven-060-166",
  cat = "ven-071-166",
  gear = "unl-138-219",
  unit = "ogn-219-298",
  wallop = "ogn-146-298",
  rune = "ogn-126-298";

function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [gear, unit, wallop, wallop],
        board: [
          { cardId: sky },
          { cardId: cat, ready: false },
          { cardId: unit, location: "battlefield:1" },
          ...Array.from({ length: 8 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: cat }] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
describe("Vendetta ready and discard abilities", () => {
  it.each(["p1", "p2"] as const)(
    "discards gear and exhausts before dealing four to %s's battlefield unit",
    (player) => {
      const g = setup(),
        source = g.id("p1", sky, "board"),
        target = g.id(player, unit, "board"),
        cost = g.id("p1", gear, "hand");
      g.playerOne.energy(1);
      const action = {
        type: "activate" as const,
        card: source,
        ability: 0,
        targets: [[target]],
        costs: [[cost]],
      };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      expect(g.card(cost).zone).toBe("trash");
      expect(g.card(source).ready).toBe(false);
      expect(g.card(target).zone).toBe("board");
      expect(g.playerOne.state.energy).toBe(0);
      g.settle({ triggerOrder: "listed" });
      expect(g.card(target).zone).toBe("trash");
    },
  );
  it("rejects non-gear payment, missing payment, and base targets", () => {
    const g = setup();
    g.playerOne.energy(1);
    const source = g.id("p1", sky, "board"),
      target = g.id("p2", unit, "board"),
      cost = g.id("p1", gear, "hand");
    for (const costs of [[], [[g.id("p1", unit, "hand")]]])
      g.playerOne.expectFailure({
        type: "activate",
        card: source,
        ability: 0,
        targets: [[target]],
        costs,
      });
    g.playerOne.expectFailure({
      type: "activate",
      card: source,
      ability: 0,
      targets: [[g.id("p2", cat, "board")]],
      costs: [[cost]],
    });
    expect(g.card(cost).zone).toBe("hand");
    expect(g.card(source).ready).toBe(true);
  });
  it("requires Energy for Sky Cruiser", () => {
    const g = setup();
    g.playerOne.expectFailure({
      type: "activate",
      card: g.id("p1", sky, "board"),
      ability: 0,
      targets: [[g.id("p2", unit, "board")]],
      costs: [[g.id("p1", gear, "hand")]],
    });
  });
  it("grants +2 only when Fretful Feline becomes ready and expires at turn end", () => {
    const g = setup(),
      id = g.id("p1", cat, "board");
    for (let i = 0; i < 2; i++) {
      g.playerOne.energy(2);
      g.playerOne.play(g.id("p1", wallop, "hand"), { targets: [[id]] });
      g.settle({ triggerOrder: "listed" });
      expect(g.might(id)).toBe(7);
    }
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.might(id)).toBe(5);
  });
  it("triggers when readied at the start of its controller's turn", () => {
    const g = setup(),
      id = g.id("p1", cat, "board");
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).ready).toBe(true);
    expect(g.might(id)).toBe(7);
  });
});
