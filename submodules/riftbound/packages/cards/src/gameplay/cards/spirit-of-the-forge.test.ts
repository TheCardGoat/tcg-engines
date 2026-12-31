import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const spirit = "rad-066-167",
  gear = "ogn-090-298",
  rune = "ogn-089-298",
  unit = "ogn-219-298",
  retreat = "ogn-104-298";
const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));

function fund(g: RiftboundTestEngine) {
  g.playerOne.energy(6);
  g.playerOne.power(rune, 1);
}
describe("Spirit of the Forge", () => {
  it.each([
    [gear, 1],
    ["rad-046-167", 8],
    ["unl-t05", 0],
  ] as const)("returns %s and gains its printed %s Energy as temporary Might", (cardId, energy) => {
    const g = new RiftboundTestEngine({
      p1: { hand: [spirit], board: [...resources(), { cardId }] },
    });
    const paid = g.id("p1", cardId, "board");
    fund(g);
    const action = { type: "play" as const, card: g.id("p1", spirit, "hand"), costs: [[paid]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    const id = g.id("p1", spirit, "board");
    expect(g.card(id).ready).toBe(false);
    if (cardId !== "unl-t05") expect(g.card(paid).zone).toBe("hand");
    g.settle();
    expect(g.card(id).ready).toBe(true);
    expect(g.might(id)).toBe(4 + energy);
    g.playerOne.endTurn();
    expect(g.might(id)).toBe(4);
  });
  it("may decline and cannot return a unit or enemy-controlled gear", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [spirit], board: [...resources(), { cardId: unit }] },
      p2: { board: [{ cardId: gear }] },
    });
    fund(g);
    const card = g.id("p1", spirit, "hand");
    for (const paid of [g.id("p1", unit, "board"), g.id("p2", gear, "board")])
      g.playerOne.expectFailure({ type: "play", card, costs: [[paid]] });
    g.playerOne.play(card);
    g.settle();
    const id = g.id("p1", spirit, "board");
    expect(g.card(id).ready).toBe(false);
    expect(g.might(id)).toBe(4);
  });
  it("returns borrowed gear to its owner while retaining its Energy value", () => {
    const g = new RiftboundTestEngine({
        p1: { hand: [spirit], board: [...resources(), { cardId: gear, owner: "p2" }] },
      }),
      paid = g.id("p1", gear, "board");
    fund(g);
    g.playerOne.play(g.id("p1", spirit, "hand"), { costs: [[paid]] });
    g.settle();
    expect(g.playerTwo.state.hand).toContain(paid);
    expect(g.might(g.id("p1", spirit, "board"))).toBe(5);
  });
  it("offers a response window and does not modify a source returned to hand", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [spirit, retreat], board: [...resources(), { cardId: gear }] },
    });
    fund(g);
    g.playerOne.play(g.id("p1", spirit, "hand"), { costs: [[g.id("p1", gear, "board")]] });
    const id = g.id("p1", spirit, "board");
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[id]] });
    g.settle();
    expect(g.card(id).zone).toBe("hand");
    expect(g.card(id).modifiers).toEqual([]);
  });
});
