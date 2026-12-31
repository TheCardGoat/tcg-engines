function discounts(g: RiftboundTestEngine) {
  const entries = g.state.players.p1.nextCardDiscounts ?? [];
  return entries.length
    ? entries.reduce(
        (sum, item) => ({ energy: sum.energy + item.energy, power: sum.power + item.power }),
        { energy: 0, power: 0 },
      )
    : undefined;
}
import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const heron = "ven-044-166",
  unit = "ogn-219-298",
  rune = "ogn-089-298";
function setup(location = "battlefield:0", copies = 1) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [unit, unit, heron, "ogn-105-298", "ven-100-166"],
        board: [
          ...Array.from({ length: copies }, () => ({ cardId: heron, location })),
          ...Array.from({ length: 12 }, () => ({ cardId: rune })),
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function first(g: RiftboundTestEngine) {
  g.playerOne.energy(4);
  g.playerOne.play(g.id("p1", unit, "hand"));
  g.settle({ triggerOrder: "listed" });
}
describe("Astral Heron", () => {
  it("discounts the next unit by two energy and consumes the grant only on success", () => {
    const g = setup();
    first(g);
    expect(discounts(g)).toEqual({ energy: 2, power: 2 });
    const action = { type: "play" as const, card: g.id("p1", unit, "hand") };
    g.playerOne.expectFailure(action);
    expect(discounts(g)).toEqual({ energy: 2, power: 2 });
    g.energy("p1", 2);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(discounts(g)).toBeUndefined();
  });
  it("reduces universal Power as well as Energy on the next spell", () => {
    const g = setup();
    first(g);
    g.energy("p1", 4);
    g.playerOne.play(g.id("p1", "ogn-105-298", "hand"), { targets: [[]] });
    expect(discounts(g)).toBeUndefined();
    g.settle({ triggerOrder: "listed" });
    expect(g.state.players.p1.played).toBe(2);
  });
  it("ignores token plays while recognizing the first completed spell", () => {
    const g = setup();
    g.energy("p1", 3);
    g.playerOne.play(g.id("p1", "ven-100-166", "hand"));
    expect(discounts(g)).toBeUndefined();
    g.settle({ triggerOrder: "listed" });
    expect(g.ids("p1", "token:tentacle", "board")).toHaveLength(2);
    expect(discounts(g)).toEqual({ energy: 2, power: 2 });
    g.energy("p1", 2);
    g.playerOne.play(g.id("p1", unit, "hand"));
    g.settle({ triggerOrder: "listed" });
    expect(discounts(g)).toBeUndefined();
  });
  it("does not trigger in base", () => {
    const g = setup("base:p1");
    first(g);
    expect(discounts(g)).toBeUndefined();
  });
  it("stacks independently for multiple Herons", () => {
    const g = setup("battlefield:0", 2);
    first(g);
    expect(discounts(g)).toEqual({ energy: 4, power: 4 });
    g.playerOne.play(g.id("p1", unit, "hand"));
    g.settle({ triggerOrder: "listed" });
    expect(discounts(g)).toBeUndefined();
  });
  it("expires unused discounts at turn end", () => {
    const g = setup();
    first(g);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(discounts(g)).toBeUndefined();
  });
});
