import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might, applyAction, suggestedActions } from "./index.ts";
import { keyword } from "./queries.ts";
const poro = "ven-007-166",
  fiend = "ven-014-166",
  ascetic = "ven-030-166",
  paws = "ven-043-166";
const fury = "ogn-007-298",
  unit = "ogn-219-298",
  retreat = "ogn-104-298";
function setup(card: string, hand: string[] = []) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand,
        board: [{ cardId: card }, ...Array.from({ length: 10 }, () => ({ cardId: fury }))],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
function settle(g: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = g.state;
    if (s.prompt?.type === "orderTriggers")
      g.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || !s.chain.length) return;
    else g.pass();
  }
  throw new Error("Unsettled");
}
function activate(g: RiftboundTestEngine, card: string, energy: number) {
  if (energy) g.energy("p1", energy);
  g.act("p1", { type: "activate", card: g.id("p1", card, "board"), ability: 0 });
  settle(g);
}
describe("Empower", () => {
  it.each([
    [ascetic, 3],
    [paws, 7],
  ] as const)("pays %s's energy cost and activates its continuous bonuses", (card, energy) => {
    const g = setup(card),
      id = g.id("p1", card, "board");
    expect(g.attempt("p1", { type: "activate", card: id, ability: 0 }).ok).toBe(false);
    activate(g, card, energy);
    expect(g.state.players.p1.energy).toBe(0);
    expect(g.state.cards[id].empowered).toBe(true);
    expect(might(g.state, g.state.cards[id])).toBe(card === paws ? 7 : 3);
    expect(keyword(g.state, g.state.cards[id], "deflect")).toBe(1);
    expect(keyword(g.state, g.state.cards[id], "shield")).toBe(card === ascetic ? 3 : 0);
    const before = g.state;
    expect(g.attempt("p1", { type: "activate", card: id, ability: 0 }).ok).toBe(false);
    expect(g.state).toEqual(before);
  });
  it("requires Fury power for Shadow Fiend and grants Assault only after empowerment", () => {
    const g = setup(fiend),
      id = g.id("p1", fiend, "board");
    expect(keyword(g.state, g.state.cards[id], "assault")).toBe(0);
    g.energy("p1", 2);
    expect(g.attempt("p1", { type: "activate", card: id, ability: 0 }).ok).toBe(false);
    g.power("p1", fury);
    g.act("p1", { type: "activate", card: id, ability: 0 });
    settle(g);
    expect(keyword(g.state, g.state.cards[id], "assault")).toBe(3);
    expect(might(g.state, g.state.cards[id])).toBe(2);
    g.act("p1", { type: "move", cards: [id], destination: "battlefield:0" });
    expect(g.state.cards[id].empowered).toBe(true);
  });
  it("pays Punching Poro's discard before resolution without targeting itself", () => {
    const g = setup(poro, [unit]),
      id = g.id("p1", poro, "board"),
      discarded = g.id("p1", unit, "hand");
    g.act("p1", { type: "activate", card: id, ability: 0, costs: [[discarded]] });
    expect(g.state.cards[discarded].zone).toBe("trash");
    expect(g.state.chain[0]?.targets).toEqual([]);
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(3);
    expect(g.state.cards[id].ready).toBe(true);
  });
  it("rejects missing or invalid discard costs atomically", () => {
    const g = setup(poro, [unit]),
      id = g.id("p1", poro, "board"),
      before = g.state;
    for (const costs of [undefined, [[]], [[id]]])
      expect(g.attempt("p1", { type: "activate", card: id, ability: 0, costs }).ok).toBe(false);
    expect(g.state).toEqual(before);
  });
  it("persists through the end of the turn", () => {
    const g = setup(paws),
      id = g.id("p1", paws, "board");
    activate(g, paws, 7);
    g.act("p1", { type: "endTurn" });
    settle(g);
    expect(g.state.cards[id].empowered).toBe(true);
    expect(might(g.state, g.state.cards[id])).toBe(7);
  });
  it("clears the status on return and permits empowerment of the next incarnation", () => {
    const g = setup(ascetic, [retreat]),
      id = g.id("p1", ascetic, "board");
    activate(g, ascetic, 3);
    g.energy("p1", 1);
    g.act("p1", { type: "play", card: g.id("p1", retreat, "hand"), targets: [[id]] });
    settle(g);
    expect(g.state.cards[id].zone).toBe("hand");
    expect(g.state.cards[id].empowered).toBeUndefined();
    g.energy("p1", 3);
    g.act("p1", { type: "play", card: id });
    settle(g);
    expect(keyword(g.state, g.state.cards[id], "shield")).toBe(0);
    activate(g, ascetic, 3);
    expect(keyword(g.state, g.state.cards[id], "shield")).toBe(3);
  });
  it("does not empower a source returned in response", () => {
    const g = setup(ascetic, [retreat]),
      id = g.id("p1", ascetic, "board");
    g.energy("p1", 4);
    g.act("p1", { type: "activate", card: id, ability: 0 });
    expect(g.attempt("p1", { type: "activate", card: id, ability: 0 }).ok).toBe(false);
    g.act("p1", { type: "play", card: g.id("p1", retreat, "hand"), targets: [[id]] });
    settle(g);
    expect(g.state.cards[id].zone).toBe("hand");
    expect(g.state.cards[id].empowered).toBeUndefined();
  });
  it("suggests legal activation before empowerment and survives JSON round trips", () => {
    const g = setup(ascetic),
      id = g.id("p1", ascetic, "board");
    g.energy("p1", 3);
    const s = JSON.parse(JSON.stringify(g.state));
    const action = Array.from(suggestedActions(s, "p1")).find(
      (a) => a.type === "activate" && a.card === id,
    );
    expect(action).toBeDefined();
    if (!action) throw new Error("Missing activation");
    expect(applyAction(s, "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(
      Array.from(suggestedActions(g.state, "p1")).some(
        (a) => a.type === "activate" && a.card === id,
      ),
    ).toBe(false);
    expect(JSON.parse(JSON.stringify(g.state)).cards[id].empowered).toBe(true);
  });
});
