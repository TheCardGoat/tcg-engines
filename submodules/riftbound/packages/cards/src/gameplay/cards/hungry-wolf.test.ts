import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const wolf = "ven-125-166",
  unit = "ogn-219-298",
  orb = "ogn-090-298",
  spell = "ogn-095-298",
  gate = "ven-150-166",
  order = "ogn-214-298",
  mind = "ogn-089-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [spell, gate],
        board: [
          { cardId: wolf, ready: false },
          { cardId: orb },
          ...Array.from({ length: 6 }, () => ({ cardId: order })),
          { cardId: mind },
        ],
      },
      p2: { board: [{ cardId: unit }, { cardId: orb, ready: false }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function action(g: RiftboundTestEngine) {
  return { type: "activate" as const, card: g.id("p1", wolf, "board"), ability: 0 };
}
function chooseUnit(g: RiftboundTestEngine, friendly = false) {
  g.playerOne.energy(1);
  g.playerOne.play(g.id("p1", spell, "hand"), {
    targets: [[friendly ? g.id("p1", wolf, "board") : g.id("p2", unit, "board")]],
  });
  g.settle();
}
describe("Hungry Wolf", () => {
  it("requires an enemy-unit choice, readies and grows once, then resets next turn", () => {
    const g = setup(),
      id = g.id("p1", wolf, "board");
    g.playerOne.power(order, 2);
    g.playerOne.expectFailure(action(g));
    chooseUnit(g);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action(g)).ok).toBe(true);
    g.act("p1", action(g));
    g.settle();
    expect(g.card(id).ready).toBe(true);
    expect(g.might(id)).toBe(5);
    g.playerOne.expectFailure(action(g));
    g.playerOne.endTurn();
    g.settle();
    expect(g.might(id)).toBe(4);
    expect(g.playerOne.state.enemyUnitTargetsThisTurn).toBe(0);
  });
  it("does not qualify from choosing a friendly unit", () => {
    const g = setup();
    chooseUnit(g, true);
    g.playerOne.power(order);
    g.playerOne.expectFailure(action(g));
    expect(g.playerOne.state.enemyUnitTargetsThisTurn ?? 0).toBe(0);
  });
  it("does not qualify from choosing enemy gear", () => {
    const g = setup();
    g.playerOne.energy(3);
    g.playerOne.power(mind);
    g.playerOne.play(g.id("p1", gate, "hand"), { targets: [[g.id("p2", orb, "board")]] });
    g.settle();
    g.playerOne.power(order);
    g.playerOne.expectFailure(action(g));
    expect(g.playerOne.state.enemyUnitTargetsThisTurn ?? 0).toBe(0);
  });
  it("qualifies from a gear ability choosing an enemy unit", () => {
    const g = setup();
    g.playerOne.activate(g.id("p1", orb, "board"), 0, { targets: [[g.id("p2", unit, "board")]] });
    g.settle();
    g.playerOne.power(order);
    g.act("p1", action(g));
    g.settle();
    expect(g.might(g.id("p1", wolf, "board"))).toBe(5);
  });
});
