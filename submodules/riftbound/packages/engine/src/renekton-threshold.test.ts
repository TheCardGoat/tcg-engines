import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, keyword, applyAction } from "./index.ts";
const renekton = "ven-092-166",
  rune = "ogn-042-298",
  sanction = "ven-035-166",
  frigid = "sfd-066-221";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [sanction, frigid],
        board: [{ cardId: renekton }, ...Array.from({ length: 24 }, () => ({ cardId: rune }))],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function pump(g: RiftboundTestEngine, count = 1) {
  for (let i = 0; i < count; i++) {
    g.playerOne.energy(1);
    g.playerOne.activate(g.id("p1", renekton, "board"), 0);
    g.settle({ triggerOrder: "listed" });
  }
}
function disempower(g: RiftboundTestEngine) {
  g.playerOne.energy(3);
  g.playerOne.power(rune);
  g.playerOne.play(g.id("p1", sanction, "hand"), {
    modes: [1],
    targets: [[g.id("p1", renekton, "board")]],
  });
  g.settle({ triggerOrder: "listed" });
}
describe("Renekton Might threshold", () => {
  it("empowers at exactly ten and grants both keywords", () => {
    const g = setup(),
      id = g.id("p1", renekton, "board");
    pump(g, 5);
    expect(g.might(id)).toBe(9);
    expect(g.card(id).empowered).toBeFalsy();
    expect(keyword(g.state, g.card(id), "ganking")).toBe(0);
    pump(g);
    expect(g.might(id)).toBe(10);
    expect(g.card(id).empowered).toBe(true);
    expect(keyword(g.state, g.card(id), "deflect")).toBe(1);
    expect(keyword(g.state, g.card(id), "ganking")).toBe(1);
  });
  it("does not retrigger merely by increasing while already above the threshold", () => {
    const g = setup(),
      id = g.id("p1", renekton, "board");
    pump(g, 6);
    disempower(g);
    expect(g.card(id).empowered).toBe(false);
    pump(g);
    expect(g.might(id)).toBe(11);
    expect(g.card(id).empowered).toBe(false);
  });
  it("triggers again after dropping below and recrossing ten", () => {
    const g = setup(),
      id = g.id("p1", renekton, "board");
    pump(g, 6);
    disempower(g);
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", frigid, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.might(id)).toBe(8);
    pump(g, 2);
    expect(g.card(id).empowered).toBe(true);
  });
  it("still empowers when Might falls below ten after the trigger has queued", () => {
    const g = setup(),
      id = g.id("p1", renekton, "board");
    pump(g, 5);
    g.playerOne.energy(1);
    g.playerOne.activate(id, 0);
    for (
      let i = 0;
      i < 20 &&
      !g.state.chain.some((item) =>
        item.ability.effects.some((effect) => effect.type === "empower"),
      );
      i++
    )
      g.pass();
    expect(g.might(id)).toBe(10);
    expect(g.card(id).empowered).toBeFalsy();
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", frigid, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.might(id)).toBe(8);
    expect(g.card(id).empowered).toBe(true);
  });
  it("keeps Empowered status when the turn's Might bonuses expire", () => {
    const g = setup(),
      id = g.id("p1", renekton, "board");
    pump(g, 6);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.might(id)).toBe(4);
    expect(g.card(id).empowered).toBe(true);
  });
  it("accepts the threshold-crossing action after JSON serialization", () => {
    const g = setup(),
      id = g.id("p1", renekton, "board");
    pump(g, 5);
    g.playerOne.energy(1);
    const action = { type: "activate" as const, card: id, ability: 0 };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).empowered).toBe(true);
  });
});
