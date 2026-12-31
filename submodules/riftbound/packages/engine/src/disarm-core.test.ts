import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, might, projectGame } from "./index.ts";
const chrono = "rad-050-167",
  unit = "ogn-219-298",
  rune = "ogn-089-298";
function settle(g: RiftboundTestEngine) {
  for (let i = 0; i < 60; i++) {
    if (g.state.prompt || !g.state.chain.length) return;
    g.pass();
  }
  throw new Error("Unsettled");
}
describe("Disarm", () => {
  it("targets only a local enemy on attack, and applies temporary -2 Might", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: chrono }] },
        p2: {
          board: [
            { cardId: unit, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const id = g.id("p1", chrono, "board"),
      target = g.id("p2", unit, "board"),
      distant = Object.values(g.state.cards).find((x) => x.location === "battlefield:1")!.id;
    g.act("p1", { type: "move", cards: [id], destination: "battlefield:0" });
    settle(g);
    for (const bad of [id, distant])
      expect(g.attempt("p1", { type: "chooseTargets", targets: [[bad]] }).ok).toBe(false);
    const action = { type: "chooseTargets" as const, targets: [[target]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(might(g.state, g.state.cards[target])).toBe(2);
    expect(g.state.prompt).toBeUndefined();
    g.pass();
    g.pass();
    for (let i = 0; i < 2; i++) {
      const p = g.state.prompt;
      if (p?.type === "damage") g.act(p.player, { type: "assignDamage", order: p.targets });
    }
    settle(g);
    expect(g.state.cards[id].zone).toBe("board");
  });
  it("does not trigger on defense or an uncontested move", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: unit }, { cardId: chrono }] },
        p2: { board: [{ cardId: chrono, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const ally = g.id("p1", chrono, "board");
    g.act("p1", { type: "move", cards: [ally], destination: "battlefield:1" });
    settle(g);
    g.pass();
    g.pass();
    settle(g);
    g.act("p1", { type: "move", cards: [g.id("p1", unit, "board")], destination: "battlefield:0" });
    settle(g);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
    expect(might(g.state, g.state.cards[g.id("p1", unit, "board")])).toBe(4);
  });
});
describe("Mysterious Chronomancer Predict 2", () => {
  it.each([0, 1, 2])("recycles %s inspected cards and orders the rest privately", (count) => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: [chrono],
        deck: [unit, "ogn-090-298", unit],
        board: Array.from({ length: 5 }, () => ({ cardId: rune })),
      },
    });
    const top = g.state.players.p1.deck.slice(0, 2);
    g.energy("p1", 5);
    g.act("p1", { type: "play", card: g.id("p1", chrono, "hand") });
    settle(g);
    expect(g.state.prompt).toMatchObject({
      type: "inspectDeck",
      cards: top,
      max: 2,
      optional: true,
    });
    expect(projectGame(g.state, "p1").choiceCards).toHaveLength(2);
    expect(projectGame(g.state, "p2").choiceCards).toBeUndefined();
    const selected = top.slice(0, count),
      order = top.slice(count).reverse();
    const action = { type: "chooseCards" as const, cards: selected, order };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.players.p1.deck.slice(0, order.length)).toEqual(order);
    expect(g.state.events.filter((e) => e.type === "recycled")).toHaveLength(count);
    expect(g.state.players.p1.hand).toHaveLength(0);
  });
});
