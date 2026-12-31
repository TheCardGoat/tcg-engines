import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const zed = "ven-112-166",
  clone = "token:shadow-clone",
  unit = "ogn-219-298",
  rune = "ogn-166-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        board: [
          { cardId: zed },
          { cardId: clone, location: "battlefield:0", ready: false },
          { cardId: unit },
          ...Array.from({ length: 6 }, () => ({ cardId: rune })),
          { cardId: "ogn-007-298" },
        ],
      },
      p2: { board: [{ cardId: clone }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function ability(g: RiftboundTestEngine, target: string) {
  return {
    type: "activate" as const,
    card: g.id("p1", zed, "board"),
    ability: 0,
    targets: [[target]],
  };
}
describe("Zed, Without a Sound", () => {
  it("creates an exhausted Clone at base on conquer, not on hold", () => {
    const g = new RiftboundTestEngine({ p1: { board: [{ cardId: zed }] } }, [
      "ogn-278-298",
      "ogn-278-298",
    ]);
    g.playerOne.move([g.id("p1", zed, "board")], "battlefield:0");
    g.settle({ showdown: true });
    expect(g.ids("p1", clone, "board")).toHaveLength(1);
    expect(g.card(g.id("p1", clone, "board"))).toMatchObject({
      ready: false,
      location: "p1:base",
    });
    g.playerOne.endTurn();
    g.settle({ showdown: true });
    g.playerTwo.endTurn();
    g.settle({ showdown: true });
    expect(g.ids("p1", clone, "board")).toHaveLength(1);
  });
  it("exchanges Zed and an exhausted friendly Clone without exhausting either", () => {
    const g = setup(),
      id = g.id("p1", zed, "board"),
      token = g.id("p1", clone, "board");
    g.playerOne.energy(1);
    g.playerOne.power(rune);
    const action = ability(g, token);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ showdown: true });
    expect(g.card(id)).toMatchObject({ location: "battlefield:0", ready: true });
    expect(g.card(token)).toMatchObject({ location: "p1:base", ready: false });
  });
  it("requires a friendly Shadow Clone rather than an enemy Clone or another unit", () => {
    const g = setup();
    g.playerOne.energy(1);
    g.playerOne.power(rune);
    for (const id of [
      g.id("p2", clone, "board"),
      g.id("p1", unit, "board"),
      g.id("p1", zed, "board"),
    ]) {
      const before = g.state;
      g.playerOne.expectFailure(ability(g, id));
      expect(g.state).toEqual(before);
    }
  });
  it("requires Chaos Power and Energy", () => {
    const g = setup(),
      id = g.id("p1", clone, "board");
    g.playerOne.energy(1);
    g.playerOne.power("ogn-007-298");
    g.playerOne.expectFailure(ability(g, id));
    g.playerOne.power(rune);
    g.act("p1", ability(g, id));
    g.settle({ showdown: true });
    expect(g.playerOne.state.energy).toBe(0);
    g.playerOne.expectFailure(ability(g, id));
  });
  it("allows same-location choices without generating movement", () => {
    const g = new RiftboundTestEngine({
      p1: { board: [{ cardId: zed }, { cardId: clone }, { cardId: rune }, { cardId: rune }] },
    });
    g.playerOne.energy(1);
    g.playerOne.power(rune);
    g.act("p1", ability(g, g.id("p1", clone, "board")));
    g.settle({ showdown: true });
    expect(g.card(g.id("p1", zed, "board")).location).toBe("p1:base");
    expect(g.card(g.id("p1", clone, "board")).movesThisTurn ?? 0).toBe(0);
  });
});
