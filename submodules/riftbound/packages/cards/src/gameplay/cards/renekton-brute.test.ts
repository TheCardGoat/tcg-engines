import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might, keyword, applyAction } from "../../../../engine/src/index.ts";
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
function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
function pump(g: RiftboundTestEngine, count = 1) {
  for (let i = 0; i < count; i++) {
    g.energy("p1", 1);
    g.playerOne.activate(g.id("p1", renekton, "board"), 0);
    settle(g);
  }
}
function disempower(g: RiftboundTestEngine) {
  g.energy("p1", 3);
  g.power("p1", rune);
  g.playerOne.play(g.id("p1", sanction, "hand"), {
    modes: [1],
    targets: [[g.id("p1", renekton, "board")]],
  });
  settle(g);
}
describe("Renekton Might threshold", () => {
  it("empowers at exactly ten and grants both keywords", () => {
    const g = setup(),
      id = g.id("p1", renekton, "board");
    pump(g, 5);
    expect(might(g.state, g.state.cards[id])).toBe(9);
    expect(g.state.cards[id].empowered).toBeFalsy();
    expect(keyword(g.state, g.state.cards[id], "ganking")).toBe(0);
    pump(g);
    expect(might(g.state, g.state.cards[id])).toBe(10);
    expect(g.state.cards[id].empowered).toBe(true);
    expect(keyword(g.state, g.state.cards[id], "deflect")).toBe(1);
    expect(keyword(g.state, g.state.cards[id], "ganking")).toBe(1);
  });
  it("does not retrigger merely by increasing while already above the threshold", () => {
    const g = setup(),
      id = g.id("p1", renekton, "board");
    pump(g, 6);
    disempower(g);
    expect(g.state.cards[id].empowered).toBe(false);
    pump(g);
    expect(might(g.state, g.state.cards[id])).toBe(11);
    expect(g.state.cards[id].empowered).toBe(false);
  });
  it("triggers again after dropping below and recrossing ten", () => {
    const g = setup(),
      id = g.id("p1", renekton, "board");
    pump(g, 6);
    disempower(g);
    g.energy("p1", 2);
    g.playerOne.play(g.id("p1", frigid, "hand"), { targets: [[id]] });
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(8);
    pump(g, 2);
    expect(g.state.cards[id].empowered).toBe(true);
  });
  it("still empowers when Might falls below ten after the trigger has queued", () => {
    const g = setup(),
      id = g.id("p1", renekton, "board");
    pump(g, 5);
    g.energy("p1", 1);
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
    expect(might(g.state, g.state.cards[id])).toBe(10);
    expect(g.state.cards[id].empowered).toBeFalsy();
    g.energy("p1", 2);
    g.playerOne.play(g.id("p1", frigid, "hand"), { targets: [[id]] });
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(8);
    expect(g.state.cards[id].empowered).toBe(true);
  });
  it("keeps Empowered status when the turn's Might bonuses expire", () => {
    const g = setup(),
      id = g.id("p1", renekton, "board");
    pump(g, 6);
    g.playerOne.endTurn();
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(4);
    expect(g.state.cards[id].empowered).toBe(true);
  });
  it("accepts the threshold-crossing action after JSON serialization", () => {
    const g = setup(),
      id = g.id("p1", renekton, "board");
    pump(g, 5);
    g.energy("p1", 1);
    const action = { type: "activate" as const, card: id, ability: 0 };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[id].empowered).toBe(true);
  });
  it("gains battlefield movement and Deflect when empowered by its Might threshold", () => {
    const spell = "ogn-058-298";
    const g = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: renekton, location: "battlefield:0" },
            ...Array.from({ length: 16 }, () => ({ cardId: rune })),
          ],
        },
        p2: { hand: [spell], board: Array.from({ length: 4 }, () => ({ cardId: rune })) },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const id = g.id("p1", renekton, "board");
    pump(g, 6);
    g.playerOne.move([id], "battlefield:1");
    g.pass();
    g.pass();
    settle(g);
    expect(g.state.cards[id].location).toBe("battlefield:1");
    g.playerOne.endTurn();
    settle(g);
    g.energy("p2", 2);
    const action = { type: "play" as const, card: g.id("p2", spell, "hand"), targets: [[id]] };
    g.playerTwo.expectFailure(action);
    g.power("p2", rune);
    g.act("p2", action);
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(6);
  });
});
