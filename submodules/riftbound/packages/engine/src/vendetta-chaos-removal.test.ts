import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
const shadows = "ven-103-166",
  wind = "ven-106-166",
  unit = "ogn-219-298",
  small = "ven-102-166",
  gear = "ogn-090-298",
  rune = "ogn-166-298",
  stupefy = "ogn-095-298";

function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [shadows, wind, stupefy],
        trash: [unit, small, gear],
        board: [{ cardId: small }, ...Array.from({ length: 6 }, () => ({ cardId: rune }))],
      },
      p2: {
        trash: [unit, small],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: small, location: "battlefield:1" },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
function fund(g: RiftboundTestEngine) {
  g.playerOne.energy(3);
  g.playerOne.power(rune);
}
describe("Shadows of the Past", () => {
  it.each([0, 1, 2])("returns %i chosen units to their respective owners' hands", (count) => {
    const g = setup();
    fund(g);
    const ids = [g.id("p1", unit, "trash"), g.id("p2", unit, "trash")].slice(0, count);
    const action = { type: "play" as const, card: g.id("p1", shadows, "hand"), targets: [ids] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    for (const id of ids) {
      expect(g.card(id).zone).toBe("hand");
      expect(g.asPlayer(g.state.cards[id].owner).state.hand).toContain(id);
    }
    expect(g.playerOne.state.trash).toHaveLength(4 - (count > 0 ? 1 : 0));
    expect(g.playerTwo.state.trash).toHaveLength(2 - (count > 1 ? 1 : 0));
  });
  it("rejects three choices, duplicate units, gear, and units outside trash atomically", () => {
    const g = setup();
    fund(g);
    const first = g.id("p1", unit, "trash"),
      second = g.id("p2", unit, "trash");
    for (const ids of [
      [first, second, g.id("p1", small, "trash")],
      [first, first],
      [g.id("p1", gear, "trash")],
      [g.id("p1", small, "board")],
    ]) {
      const before = g.state;
      g.playerOne.expectFailure({
        type: "play",
        card: g.id("p1", shadows, "hand"),
        targets: [ids],
      });
      expect(g.state).toEqual(before);
    }
  });
});
describe("Wind and Ghosts", () => {
  it.each([
    [small, "banished"],
    [unit, "hand"],
  ] as const)("resolves %s to %s", (card, zone) => {
    const g = setup();
    fund(g);
    const id = g.id("p2", card, "board");
    g.playerOne.play(g.id("p1", wind, "hand"), { targets: [[id]] });
    g.settle();
    expect(g.card(id).zone).toBe(zone);
    if (zone === "hand") expect(g.playerTwo.state.hand).toContain(id);
  });
  it("rechecks Might after a reaction changes it from four to three", () => {
    const g = setup();
    fund(g);
    g.playerOne.energy(1);
    const id = g.id("p2", unit, "board");
    g.playerOne.play(g.id("p1", wind, "hand"), { targets: [[id]] });
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.play(g.id("p1", stupefy, "hand"), { targets: [[id]] });
    g.settle();
    expect(g.card(id).zone).toBe("banished");
  });
  it("allows a friendly unit at a battlefield but rejects a unit at base", () => {
    const g = setup();
    fund(g);
    const id = g.id("p1", small, "board");
    const action = { type: "play" as const, card: g.id("p1", wind, "hand"), targets: [[id]] };
    g.playerOne.expectFailure(action);
    g.playerOne.move([id], "battlefield:0");
    g.settle();
    expect(g.state.showdown).toBeDefined();
    if (g.state.priority !== "p1") g.pass();
    g.act("p1", action);
    g.settle();
    expect(g.card(id).zone).toBe("banished");
  });
});
