import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  activatedAbilities,
  applyAction,
} from "../../../../engine/src/index.ts";
const spell = "ven-142-166",
  unit = "ogn-219-298",
  rune = "ogn-126-298",
  calm = "ogn-042-298",
  discipline = "ogn-058-298",
  retreat = "ogn-104-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [spell, spell, discipline, retreat],
        board: [
          { cardId: unit, ready: false },
          ...Array.from({ length: 15 }, () => ({ cardId: rune })),
          { cardId: calm },
        ],
      },
      p2: {
        board: [
          { cardId: unit, ready: false },
          ...Array.from({ length: 4 }, () => ({ cardId: rune })),
        ],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function play(g: RiftboundTestEngine, id: string) {
  g.playerOne.energy(4);
  g.playerOne.play(g.id("p1", spell, "hand"), { targets: [[id]] });
  g.settle({ triggerOrder: "listed" });
}
describe("Dominus", () => {
  it("doubles current Might and grants a paid ready ability that survives serialization", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    play(g, id);
    expect(g.might(id)).toBe(8);
    const ability = activatedAbilities(g.state, g.card(id)).find((a) => a.id === "temporary:0");
    expect(ability).toBeDefined();
    const action = { type: "activate" as const, card: id, ability: "temporary:0" };
    g.playerOne.expectFailure(action);
    g.playerOne.power(rune);
    g.playerOne.power(calm);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.card(id).ready).toBe(false);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).ready).toBe(true);
    expect(g.playerOne.state.power.body).toBe(0);
    expect(g.playerOne.state.power.calm).toBe(0);
  });
  it("uses Might after a response resolves", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    g.playerOne.energy(6);
    g.playerOne.play(g.id("p1", spell, "hand"), { targets: [[id]] });
    g.playerOne.play(g.id("p1", discipline, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.might(id)).toBe(12);
  });
  it("keeps subsequent modifiers additive rather than doubling them", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    play(g, id);
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", discipline, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.might(id)).toBe(10);
  });
  it("supports enemy units without letting the caster activate their ability", () => {
    const g = setup(),
      id = g.id("p2", unit, "board");
    play(g, id);
    expect(g.might(id)).toBe(8);
    expect(activatedAbilities(g.state, g.card(id)).some((a) => a.id === "temporary:0")).toBe(true);
    g.playerOne.expectFailure({ type: "activate", card: id, ability: "temporary:0" });
  });
  it("expires both the modifier and activated ability at end of turn", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    play(g, id);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.might(id)).toBe(4);
    expect(activatedAbilities(g.state, g.card(id))).toHaveLength(0);
  });
  it("clears the grant on zone change", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    play(g, id);
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("hand");
    expect(g.card(id).grantedActivated).toEqual([]);
  });
  it("stacks independent grants and snapshots each doubling", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    play(g, id);
    play(g, id);
    expect(g.might(id)).toBe(16);
    expect(activatedAbilities(g.state, g.card(id)).map((a) => a.id)).toEqual([
      "temporary:0",
      "temporary:1",
    ]);
  });
});
