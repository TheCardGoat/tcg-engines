import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const avian = "rad-027-167",
  unit = "ogn-219-298",
  unlimited = "ogn-078-298",
  reaction = "ogn-207-298";
function setup(buff = 0, cardId = unit) {
  return new RiftboundTestEngine(
    {
      p1: { hand: [reaction], board: [{ cardId: avian }, { cardId, buff }] },
      p2: { board: [{ cardId: unit, buff }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

describe("Iridescent Avian", () => {
  it.each(["p1", "p2"] as const)("buffs an unbuffed %s unit and exhausts itself", (player) => {
    const g = setup(),
      id = g.id("p1", avian, "board"),
      target = g.id(player, unit, "board");
    g.playerOne.activate(id, 0, { targets: [[target]] });
    expect(g.card(id).ready).toBe(false);
    g.settle();
    expect(g.card(target).buff).toBe(1);
    expect(g.might(target)).toBe(5);
    g.playerOne.expectFailure({ type: "activate", card: id, ability: 0, targets: [[target]] });
  });
  it.each([unit, unlimited])("gives temporary Might instead of an extra buff to %s", (cardId) => {
    const g = setup(1, cardId),
      target = g.id("p1", cardId, "board"),
      before = g.might(target);
    const action = {
      type: "activate" as const,
      card: g.id("p1", avian, "board"),
      ability: 0,
      targets: [[target]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.card(target).buff).toBe(1);
    expect(g.might(target)).toBe(before + 2);
    expect(g.state.events.filter((e) => e.type === "buffed")).toHaveLength(0);
    g.playerOne.endTurn();
    expect(g.might(target)).toBe(before);
  });
  it("checks the buff after a Reaction spends it", () => {
    const g = setup(1),
      target = g.id("p1", unit, "board");
    g.playerOne.activate(g.id("p1", avian, "board"), 0, { targets: [[target]] });
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.play(g.id("p1", reaction, "hand"), { costs: [[target]], targets: [[target]] });
    expect(g.card(target).buff).toBe(0);
    g.settle();
    expect(g.card(target).buff).toBe(1);
    expect(g.might(target)).toBe(8);
  });
  it("may buff itself without readying itself", () => {
    const g = setup(),
      id = g.id("p1", avian, "board");
    g.playerOne.activate(id, 0, { targets: [[id]] });
    g.settle();
    expect(g.card(id)).toMatchObject({ ready: false, buff: 1 });
    expect(g.might(id)).toBe(4);
  });
});
