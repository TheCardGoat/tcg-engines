import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, projectGame } from "../../../../engine/src/index.ts";
const legend = "ven-141-166",
  rune = "ogn-089-298",
  unit = "ogn-219-298",
  mage = "ven-093-166";
function setup() {
  return new RiftboundTestEngine({
    p1: {
      legend,
      hand: [unit, "ogn-095-298", "ogn-090-298"],
      board: [
        { cardId: mage, location: "battlefield:0" },
        { cardId: "ogn-184-298" },
        ...Array.from({ length: 8 }, () => ({ cardId: rune })),
      ],
    },
  });
}
function grant(g: RiftboundTestEngine) {
  g.playerOne.power(rune, 2);
  g.playerOne.activate(g.id("p1", legend, "legend"), 0);
}

describe("Butcher of the Sands", () => {
  it("adds two restricted Energy immediately and pays a unit's remaining cost", () => {
    const g = setup();
    grant(g);
    expect(g.state.chain).toHaveLength(0);
    expect(g.playerOne.state).toMatchObject({ unitEnergy: 2, energy: 0 });
    expect(projectGame(g.state, "p2").players.p1.unitEnergy).toBe(2);
    g.playerOne.energy(2);
    const a = { type: "play" as const, card: g.id("p1", unit, "hand"), energyPayment: { unit: 2 } };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
    g.act("p1", a);
    expect(g.playerOne.state).toMatchObject({ energy: 0, unitEnergy: 0 });
  });
  it("pays a unit's activated ability", () => {
    const g = setup();
    grant(g);
    g.playerOne.activate(g.id("p1", mage, "board"), 0);
    g.settle();
    expect(g.card(g.id("p1", mage, "board")).empowered).toBe(true);
    expect(g.playerOne.state.unitEnergy).toBe(0);
  });
  it("cannot pay spells or gear, even with an explicit allocation", () => {
    const g = setup();
    grant(g);
    for (const allocation of [undefined, { unit: 1 }]) {
      g.playerOne.expectFailure({
        type: "play",
        card: g.id("p1", "ogn-095-298", "hand"),
        targets: [[g.id("p1", mage, "board")]],
        energyPayment: allocation,
      });
      g.playerOne.expectFailure({
        type: "play",
        card: g.id("p1", "ogn-090-298", "hand"),
        energyPayment: allocation,
      });
      g.playerOne.expectFailure({
        type: "activate",
        card: g.id("p1", "ogn-184-298", "board"),
        ability: 0,
        targets: [[g.id("p1", mage, "board")]],
        energyPayment: allocation,
      });
    }
    expect(g.playerOne.state.unitEnergy).toBe(2);
  });
  it("allows preserving restricted Energy using ordinary Energy", () => {
    const g = setup();
    grant(g);
    g.playerOne.energy(2);
    g.playerOne.activate(g.id("p1", mage, "board"), 0, { energyPayment: { unit: 0 } });
    g.settle();
    expect(g.playerOne.state).toMatchObject({ energy: 0, unitEnergy: 2 });
    g.playerOne.endTurn();
    expect(g.playerOne.state.unitEnergy).toBe(0);
  });
  it("requires both Power and a ready legend", () => {
    const g = setup();
    const a = { type: "activate" as const, card: g.id("p1", legend, "legend"), ability: 0 };
    g.playerOne.power(rune);
    g.playerOne.expectFailure(a);
    g.playerOne.power(rune);
    g.act("p1", a);
    g.playerOne.power(rune, 2);
    g.playerOne.expectFailure(a);
  });
});
