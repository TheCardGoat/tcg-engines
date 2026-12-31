import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  suggestedActions,
  applyAction,
} from "../../../../engine/src/index.ts";
const sanction = "ven-035-166",
  poro = "ven-007-166",
  rune = "ogn-042-298",
  unit = "ogn-219-298",
  retreat = "ogn-104-298",
  gear = "unl-138-219";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [sanction, sanction, retreat, unit, unit],
        board: [
          { cardId: poro },
          { cardId: gear },
          ...Array.from({ length: 18 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: poro }] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function empower(g: RiftboundTestEngine, id: string) {
  g.playerOne.activate(id, 0, { costs: [[g.id("p1", unit, "hand")]] });
  g.settle({ triggerOrder: "listed" });
}
function fund(g: RiftboundTestEngine) {
  g.playerOne.energy(3);
  g.playerOne.power(rune);
}
function play(g: RiftboundTestEngine, id: string, mode: number) {
  fund(g);
  g.playerOne.play(g.id("p1", sanction, "hand"), { modes: [mode], targets: [[id]] });
  g.settle({ triggerOrder: "listed" });
}
describe("Sanction", () => {
  it.each(["p1", "p2"] as const)("empowers %s's unit until end of turn", (owner) => {
    const g = setup(),
      id = g.id(owner, poro, "board");
    play(g, id, 0);
    expect(g.might(id)).toBe(3);
    expect(g.state.delayedTriggers).toHaveLength(1);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).empowered).toBe(false);
    expect(g.might(id)).toBe(2);
  });
  it("restores an empowered unit after temporarily disempowering it", () => {
    const g = setup(),
      id = g.id("p1", poro, "board");
    empower(g, id);
    play(g, id, 1);
    expect(g.card(id).empowered).toBe(false);
    expect(g.state.delayedTriggers).toHaveLength(1);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).empowered).toBe(true);
    expect(g.might(id)).toBe(3);
  });
  it("can choose an already empowered unit with mode zero and removes its status at end", () => {
    const g = setup(),
      id = g.id("p1", poro, "board");
    empower(g, id);
    play(g, id, 0);
    expect(g.state.events.filter((e) => e.type === "empowered" && e.card === id)).toHaveLength(1);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).empowered).toBe(false);
  });
  it("rejects mode one on an unempowered unit and either mode on gear", () => {
    const g = setup();
    fund(g);
    const before = g.state,
      spell = g.id("p1", sanction, "hand");
    for (const [id, mode] of [
      [g.id("p1", poro, "board"), 1],
      [g.id("p1", gear, "board"), 0],
      [g.id("p1", gear, "board"), 1],
    ] as const)
      g.playerOne.expectFailure({ type: "play", card: spell, modes: [mode], targets: [[id]] });
    expect(g.state).toEqual(before);
  });
  it.each([0, 1])("delayed mode %i does not affect a replayed incarnation", (mode) => {
    const g = setup(),
      id = g.id("p1", poro, "board");
    if (mode === 1) empower(g, id);
    play(g, id, mode);
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    g.playerOne.energy(2);
    g.playerOne.play(id);
    g.settle({ triggerOrder: "listed" });
    if (mode === 0) empower(g, id);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(!!g.card(id).empowered).toBe(mode === 0);
  });
  it("mode one mistargets if a response already disempowered its target", () => {
    const g = setup(),
      id = g.id("p1", poro, "board");
    empower(g, id);
    fund(g);
    g.playerOne.play(g.id("p1", sanction, "hand"), { modes: [1], targets: [[id]] });
    play(g, id, 1);
    expect(g.state.delayedTriggers).toHaveLength(1);
    expect(g.card(id).empowered).toBe(false);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).empowered).toBe(true);
  });
  it("suggests the empowered-only mode and preserves its choice through JSON", () => {
    const g = setup(),
      id = g.id("p1", poro, "board");
    empower(g, id);
    fund(g);
    const spell = g.id("p1", sanction, "hand");
    const action = Array.from(suggestedActions(g.state, "p1")).find(
      (a) => a.type === "play" && a.card === spell && a.modes?.[0] === 1,
    );
    if (!action) throw new Error("Missing mode");
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  });
});
