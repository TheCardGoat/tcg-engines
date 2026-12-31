import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, might } from "../../../../engine/src/index.ts";
const deep = "ven-100-166",
  leader = "ven-121-166",
  heart = "ven-155-166",
  rune = "ogn-089-298",
  recall = "ven-052-166",
  token = "token:tentacle";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        legend: heart,
        hand: [deep, recall],
        board: [{ cardId: leader }, ...Array.from({ length: 10 }, () => ({ cardId: rune }))],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 80 });
}
function cast(g: RiftboundTestEngine, from: "hand" | "trash") {
  g.energy("p1", 3);
  const action = { type: "play" as const, card: g.id("p1", deep, from) };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  settle(g);
}
describe("Up from the Deep", () => {
  it("plays two exhausted Bilgewater Tentacles and two more with Flow", () => {
    const g = setup(),
      spell = g.id("p1", deep, "hand");
    cast(g, "hand");
    let ids = g.ids("p1", token, "board");
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) {
      expect(g.state.cards[id]).toMatchObject({ ready: false, location: "p1:base" });
      expect(might(g.state, g.state.cards[id])).toBe(1);
    }
    expect(g.state.cards[g.id("p1", heart, "legend")].empowered).toBeFalsy();
    expect(might(g.state, g.state.cards[g.id("p1", leader, "board")])).toBe(7);
    cast(g, "trash");
    ids = g.ids("p1", token, "board");
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
    expect(g.state.cards[spell].zone).toBe("banished");
    expect(g.state.cards[g.id("p1", heart, "legend")].empowered).toBe(true);
    expect(might(g.state, g.state.cards[g.id("p1", leader, "board")])).toBe(11);
  });
  it("does not create tokens when Energy is insufficient", () => {
    const g = setup();
    g.energy("p1", 2);
    const before = g.state;
    g.playerOne.expectFailure({ type: "play", card: g.id("p1", deep, "hand") });
    expect(g.state).toEqual(before);
  });
  it("removes a Tentacle when returned to hand", () => {
    const g = setup();
    cast(g, "hand");
    const id = g.id("p1", token, "board");
    g.energy("p1", 1);
    g.power("p1", rune);
    g.playerOne.play(g.id("p1", recall, "hand"), { modes: [0], targets: [[id]] });
    settle(g);
    expect(g.state.cards[id].zone).toBe("removed");
    expect(g.state.players.p1.hand).not.toContain(id);
  });
});
