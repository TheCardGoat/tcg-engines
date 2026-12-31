import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
const drake = "ven-048-166",
  mesmerize = "ven-052-166",
  gate = "ven-150-166",
  unit = "ogn-219-298",
  gear = "unl-138-219",
  rune = "ogn-089-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [drake, mesmerize, gate],
        deck: [unit, unit],
        board: [
          { cardId: unit, ready: false },
          { cardId: gear, ready: false },
          ...Array.from({ length: 6 }, () => ({ cardId: rune })),
        ],
      },
      p2: {
        board: [
          { cardId: unit, ready: false },
          { cardId: gear, ready: false },
          { cardId: rune, ready: false },
        ],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function fund(g: RiftboundTestEngine, energy: number) {
  g.playerOne.energy(energy);
  g.playerOne.power(rune);
}
describe("Vendetta Mind effects", () => {
  it("draws one through Cloud Drake's play trigger", () => {
    const g = setup();
    g.playerOne.energy(6);
    g.playerOne.play(g.id("p1", drake, "hand"));
    expect(g.playerOne.state.deck).toHaveLength(2);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.deck).toHaveLength(1);
    expect(g.playerOne.state.hand).toHaveLength(3);
    expect(g.card(g.id("p1", drake, "board")).ready).toBe(false);
  });
  it("returns a friendly unit to hand", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    fund(g, 1);
    g.playerOne.play(g.id("p1", mesmerize, "hand"), { modes: [0], targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("hand");
  });
  it("reduces enemy Might only until the turn ends", () => {
    const g = setup(),
      id = g.id("p2", unit, "board");
    fund(g, 1);
    g.playerOne.play(g.id("p1", mesmerize, "hand"), { modes: [1], targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.might(id)).toBe(2);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.might(id)).toBe(4);
  });
  it("rejects incorrect allegiance and gear for either mode", () => {
    const g = setup();
    fund(g, 1);
    for (const [mode, id] of [
      [0, g.id("p2", unit, "board")],
      [1, g.id("p1", unit, "board")],
      [0, g.id("p1", gear, "board")],
      [1, g.id("p2", gear, "board")],
    ] as const)
      g.playerOne.expectFailure({
        type: "play",
        card: g.id("p1", mesmerize, "hand"),
        modes: [mode],
        targets: [[id]],
      });
  });
  it("readies four mixed permanents of either player and survives serialization", () => {
    const g = setup();
    fund(g, 3);
    const ids = [
      g.id("p1", unit, "board"),
      g.id("p1", gear, "board"),
      g.id("p2", rune, "board"),
      g.id("p2", unit, "board"),
    ];
    const action = { type: "play" as const, card: g.id("p1", gate, "hand"), targets: [ids] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    for (const id of ids) expect(g.card(id).ready).toBe(true);
    expect(g.card(g.id("p2", gear, "board")).ready).toBe(false);
  });
  it("allows zero choices", () => {
    const g = setup();
    fund(g, 3);
    g.playerOne.play(g.id("p1", gate, "hand"), { targets: [[]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("rejects five choices and duplicate choices", () => {
    const g = setup();
    fund(g, 3);
    const ids = [
      g.id("p1", unit, "board"),
      g.id("p1", gear, "board"),
      g.id("p2", rune, "board"),
      g.id("p2", unit, "board"),
      g.id("p2", gear, "board"),
    ];
    for (const targets of [ids, [ids[0], ids[0]]])
      g.playerOne.expectFailure({
        type: "play",
        card: g.id("p1", gate, "hand"),
        targets: [targets],
      });
  });
});
