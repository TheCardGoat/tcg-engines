import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, keyword, applyAction } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const hunter = "ven-070-166",
  lifeblade = "ven-093-166",
  sunhawk = "ven-122-166",
  marauder = "ven-074-166",
  roar = "ven-072-166",
  tools = "ven-077-166",
  claw = "ven-078-166",
  emissary = "ven-128-166",
  disc = "ven-087-166",
  formula = "ven-062-166";
const body = "ogn-126-298",
  order = "ogn-214-298",
  unit = "ogn-219-298",
  big = "ogn-088-298";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...[body, order].flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId }))),
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
function settle(g: RiftboundTestEngine, combat = false) {
  for (let i = 0; i < 100; i++) {
    const s = g.state;
    if (s.prompt?.type === "orderTriggers") g.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    else if (combat && s.prompt?.type === "damage")
      g.asPlayer(s.prompt.player).assignDamage(s.prompt.targets);
    else if (s.prompt) return;
    else if (s.chain.length || (combat && s.showdown)) g.pass();
    else return;
  }
  throw new Error("Unsettled");
}
function activate(g: RiftboundTestEngine, card: string, energy: number, ability = 0) {
  if (energy) g.playerOne.energy(energy);
  g.playerOne.activate(g.id("p1", card, "board"), ability);
  settle(g);
}
describe("Vendetta Empower definitions", () => {
  it.each([
    [hunter, 3, 4, 6],
    [lifeblade, 2, 4, 5],
  ] as const)("%s gains Might and battlefield movement", (card, cost, before, after) => {
    const g = setup({ board: [{ cardId: card, location: "battlefield:0" }] }),
      id = g.id("p1", card, "board"),
      action = { type: "move" as const, cards: [id], destination: "battlefield:1" as const };
    expect(g.might(id)).toBe(before);
    g.playerOne.expectFailure(action);
    activate(g, card, cost);
    expect(g.might(id)).toBe(after);
    expect(keyword(g.state, g.card(id), "ganking")).toBe(1);
    g.act("p1", action);
    settle(g, true);
    expect(g.card(id).location).toBe("battlefield:1");
  });
  it("Sunhawk gains +1 Might and Deflect 2", () => {
    const g = setup({ board: [{ cardId: sunhawk }] }),
      id = g.id("p1", sunhawk, "board");
    expect(keyword(g.state, g.card(id), "deflect")).toBe(0);
    activate(g, sunhawk, 2);
    expect(g.might(id)).toBe(4);
    expect(keyword(g.state, g.card(id), "deflect")).toBe(2);
  });
  it.each([0, 1])(
    "Marauder accepts alternative cost %i and disallows both afterward",
    (ability) => {
      const g = setup({ board: [{ cardId: marauder }] }),
        id = g.id("p1", marauder, "board");
      if (ability) g.playerOne.power(body);
      activate(g, marauder, ability ? 0 : 1, ability);
      expect(g.might(id)).toBe(3);
      for (const a of [0, 1]) g.playerOne.expectFailure({ type: "activate", card: id, ability: a });
    },
  );
  it("Marauder's Power alternative requires Body", () => {
    const g = setup({ board: [{ cardId: marauder }] });
    g.playerOne.power(order);
    g.playerOne.expectFailure({
      type: "activate",
      card: g.id("p1", marauder, "board"),
      ability: 1,
    });
  });
  it.each([false, true])(
    "Guttural Roar gives the right temporary bonus, empowered=%s",
    (active) => {
      const g = setup({ hand: [roar], board: [{ cardId: marauder }] }),
        id = g.id("p1", marauder, "board");
      if (active) activate(g, marauder, 1);
      g.playerOne.energy(2);
      g.playerOne.play(g.id("p1", roar, "hand"), { targets: [[id]] });
      settle(g);
      expect(g.might(id)).toBe(active ? 7 : 4);
      g.playerOne.endTurn();
      settle(g);
      expect(g.might(id)).toBe(active ? 3 : 2);
    },
  );
  it.each([false, true])("Tools can strengthen an enemy unit, empowered=%s", (active) => {
    const g = setup({ board: [{ cardId: tools }] }, { board: [{ cardId: unit }] }),
      id = g.id("p1", tools, "board"),
      target = g.id("p2", unit, "board");
    if (active) activate(g, tools, 2);
    g.playerOne.activate(id, 1, { targets: [[target]] });
    settle(g);
    expect(g.card(id).ready).toBe(false);
    expect(g.might(target)).toBe(active ? 8 : 6);
    g.playerOne.endTurn();
    settle(g);
    expect(g.might(target)).toBe(4);
  });
  it.each([false, true])("Witherclaw channels only if Empowered when it dies (%s)", (active) => {
    const g = setup(
        { runeDeck: [body, order, body], board: [{ cardId: claw }] },
        { board: [{ cardId: big, location: "battlefield:0" }] },
      ),
      id = g.id("p1", claw, "board");
    if (active) {
      g.playerOne.power(body);
      g.playerOne.power(order);
      activate(g, claw, 1);
      expect(g.might(id)).toBe(6);
    }
    const deck = [...g.playerOne.state.runeDeck];
    g.playerOne.move([id], "battlefield:0");
    settle(g, true);
    expect(g.card(id).zone).toBe("trash");
    expect(g.playerOne.state.runeDeck).toHaveLength(deck.length - (active ? 2 : 0));
    if (active)
      for (const rune of deck.slice(0, 2))
        expect(g.card(rune)).toMatchObject({ zone: "board", ready: false });
  });
  it.each([false, true])(
    "Emissary creates two Recruits only if Empowered when it dies (%s)",
    (active) => {
      const g = setup(
          { board: [{ cardId: emissary }] },
          { board: [{ cardId: big, location: "battlefield:0" }] },
        ),
        id = g.id("p1", emissary, "board");
      if (active) {
        g.playerOne.power(order);
        activate(g, emissary, 1);
      }
      g.playerOne.move([id], "battlefield:0");
      settle(g, true);
      const tokens = g.ids("p1", "ogn-271-298", "board");
      expect(tokens).toHaveLength(active ? 2 : 0);
      for (const token of tokens) {
        expect(g.card(token)).toMatchObject({ location: "p1:base", ready: false });
        expect(g.might(token)).toBe(1);
      }
    },
  );
  it("Disc spends Empowered and exhausts to create its Mech", () => {
    const g = setup({ board: [{ cardId: disc }, { cardId: formula }] }),
      id = g.id("p1", disc, "board");
    g.playerOne.activate(g.id("p1", formula, "board"), 0, { targets: [[id]] });
    settle(g);
    g.playerOne.energy(1);
    const action = { type: "activate" as const, card: id, ability: 1, costs: [[id]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.card(id)).toMatchObject({ empowered: false, ready: false });
    settle(g);
    const token = g.id("p1", "token:mech", "board");
    expect(g.card(token)).toMatchObject({ location: "p1:base", ready: false });
    expect(g.might(token)).toBe(3);
  });
  it("Disc cannot create a Mech without Empowered and its own Empower exhausts", () => {
    const g = setup({ board: [{ cardId: disc }] }),
      id = g.id("p1", disc, "board");
    g.playerOne.energy(1);
    g.playerOne.expectFailure({ type: "activate", card: id, ability: 1, costs: [[id]] });
    activate(g, disc, 0);
    expect(g.card(id)).toMatchObject({ empowered: true, ready: false });
  });
});
