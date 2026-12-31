import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const profiteer = "ven-082-166",
  poro = "ven-007-166",
  unit = "ogn-219-298",
  gear = "ogn-090-298",
  legend = "ven-147-166",
  rune = "ogn-126-298";

function setup(empower = true) {
  const g = new RiftboundTestEngine(
    {
      p1: {
        hand: [profiteer, unit],
        board: [{ cardId: poro }, ...Array.from({ length: 5 }, () => ({ cardId: rune }))],
      },
      p2: { legend, board: [{ cardId: unit }, { cardId: gear }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  if (empower) {
    g.playerOne.activate(g.id("p1", poro, "board"), 0, { costs: [[g.id("p1", unit, "hand")]] });
    g.settle({ triggerOrder: "listed" });
  }
  g.playerOne.energy(4);
  g.playerOne.play(g.id("p1", profiteer, "hand"));
  return g;
}
describe("Profiteer", () => {
  it.each([unit, gear, legend])("disempowers as a cost before empowering an enemy %s", (card) => {
    const g = setup(),
      payment = g.id("p1", poro, "board"),
      target = g.id("p2", card);
    const action = {
      type: "chooseTargets" as const,
      targets: [[target]],
      payCost: true,
      costs: [[payment]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.card(payment).empowered).toBe(false);
    expect(g.card(target).empowered).toBeFalsy();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).empowered).toBe(true);
  });
  it("can disempower and then empower the same object", () => {
    const g = setup(),
      id = g.id("p1", poro, "board");
    g.playerOne.chooseTargets([[id]], { payCost: true, costs: [[id]] });
    expect(g.card(id).empowered).toBe(false);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).empowered).toBe(true);
  });
  it("can decline without paying or choosing a target", () => {
    const g = setup(),
      id = g.id("p1", poro, "board");
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).empowered).toBe(true);
  });
  it("rejects an unempowered payment and a rune target", () => {
    const g = setup(),
      payment = g.id("p1", poro, "board"),
      target = g.id("p2", unit, "board");
    g.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[target]],
      payCost: true,
      costs: [[g.id("p1", profiteer, "board")]],
    });
    g.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[g.id("p1", rune, "board")]],
      payCost: true,
      costs: [[payment]],
    });
    expect(g.card(payment).empowered).toBe(true);
  });
});
