import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const ekko = "rad-139-167",
  ziggs = "rad-141-167",
  mines = "rad-142-167",
  bomb = "token:bomb",
  small = "rad-131-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  order = "ogn-214-298",
  fury = "ogn-007-298";
const resources = () =>
  [order, fury, "ogn-042-298", "ogn-089-298", "ogn-126-298", "ogn-166-298"].flatMap((cardId) =>
    Array.from({ length: 8 }, () => ({ cardId })),
  );
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    { p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] }, p2 },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(g: RiftboundTestEngine, id: string) {
  const c = getGameplayCard(id).cost;
  g.playerOne.energy(c.energy);
  if (c.power) g.playerOne.power(c.domains[0] === "order" ? order : fury, c.power);
}
function prime(g: RiftboundTestEngine, printing = ekko) {
  const source = g.id("p1", printing, "legend");
  g.playerOne.expectFailure({ type: "activate", card: source, ability: 1, costs: [[source]] });
  g.playerOne.energy(1);
  g.playerOne.activate(source, 0);
  g.settle({ triggerOrder: "listed" });
  expect(g.card(source)).toMatchObject({ empowered: true, ready: false });
  g.playerOne.expectFailure({ type: "activate", card: source, ability: 0 });
  g.playerOne.endTurn();
  g.settle({ triggerOrder: "listed" });
  g.playerTwo.endTurn();
  g.settle({ triggerOrder: "listed" });
  g.playerOne.activate(source, 1, { costs: [[source]] });
  g.settle({ triggerOrder: "listed" });
  expect(g.card(source)).toMatchObject({ empowered: false, ready: false });
}
describe("Boy Who Shattered Time", () => {
  it.each([ekko, "rad-168-167"])(
    "keeps its benefit through a spell, discounts only the next unit, and grants its end kill: %s",
    (printing) => {
      const g = setup({
        legend: printing,
        hand: [small, small, "ogn-104-298"],
        board: [{ cardId: unit }],
      });
      prime(g, printing);
      fund(g, "ogn-104-298");
      g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), {
        targets: [[g.id("p1", unit, "board")]],
      });
      g.settle({ triggerOrder: "listed" });
      expect(g.playerOne.state.nextUnitPlays).toHaveLength(1);
      const first = g.ids("p1", small, "hand")[0],
        second = g.ids("p1", small, "hand")[1];
      g.playerOne.energy(1);
      const action = { type: "play" as const, card: first };
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle({ triggerOrder: "listed" });
      expect(g.playerOne.state.nextUnitPlays).toBeUndefined();
      expect(g.card(first).grantedTriggers).toHaveLength(1);
      g.playerOne.expectFailure({ type: "play", card: second });
      fund(g, small);
      g.playerOne.play(second);
      g.settle({ triggerOrder: "listed" });
      g.playerOne.endTurn();
      g.settle({ triggerOrder: "listed" });
      expect(g.card(first).zone).toBe("trash");
      expect(g.card(second).zone).toBe("board");
    },
  );
  it("does not retain the granted kill after returning and replaying the unit", () => {
    const g = setup({ legend: ekko, hand: [small, "ogn-104-298"] });
    prime(g);
    const target = g.id("p1", small, "hand");
    g.playerOne.energy(1);
    g.playerOne.play(target);
    g.settle({ triggerOrder: "listed" });
    fund(g, "ogn-104-298");
    g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), { targets: [[target]] });
    g.settle({ triggerOrder: "listed" });
    fund(g, small);
    g.playerOne.play(target);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).grantedTriggers ?? []).toHaveLength(0);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).zone).toBe("board");
  });
  it("expires unused benefits at turn end", () => {
    const g = setup({ legend: ekko, hand: [small] });
    prime(g);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.nextUnitPlays).toBeUndefined();
    g.playerTwo.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerOne.energy(1);
    g.playerOne.expectFailure({ type: "play", card: g.id("p1", small, "hand") });
  });
  it("applies to a unit token and does not follow that token out of play", () => {
    const g = setup({ legend: ekko, hand: ["rad-127-167"] });
    prime(g);
    fund(g, "rad-127-167");
    g.act("p1", { type: "play", card: g.id("p1", "rad-127-167", "hand") });
    g.settle({ triggerOrder: "listed" });
    const tokens = g.ids("p1", "ogn-271-298", "board");
    expect(tokens).toHaveLength(2);
    expect(tokens.filter((id) => g.card(id).grantedTriggers?.length)).toHaveLength(1);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(tokens.filter((id) => g.card(id).zone === "board")).toHaveLength(1);
  });
});
describe("Hexplosives Expert", () => {
  it.each([
    [ziggs, "battlefield:0"],
    [ziggs, "battlefield:1"],
    ["rad-169-167", "battlefield:0"],
    ["rad-169-167", "battlefield:1"],
  ] as const)("pays universal Power and plays one Bomb: %s at %s", (printing, location) => {
    const g = setup({ legend: printing });
    const source = g.id("p1", printing, "legend");
    g.playerOne.energy(1);
    g.playerOne.power(order);
    g.playerOne.activate(source, 0);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(source).ready).toBe(false);
    expect(g.state.prompt).toMatchObject({ type: "token", cardId: bomb });
    g.playerOne.expectFailure({ type: "chooseLocation", location: "p1:base" });
    const action = { type: "chooseLocation" as const, location };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(g.id("p1", bomb, "board"))).toMatchObject({ location, ready: true });
    g.playerOne.expectFailure({ type: "activate", card: source, ability: 0 });
  });
});
describe("Hexplosive Minefield", () => {
  it("remembers only the selected kills through cascading Bomb deaths and respawns them together", () => {
    const g = setup(
      {
        hand: [mines],
        board: Array.from({ length: 3 }, () => ({
          cardId: bomb,
          location: "battlefield:0" as const,
        })),
      },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const original = g.ids("p1", bomb, "board"),
      enemy = g.id("p2", big);
    fund(g, mines);
    g.playerOne.play(g.id("p1", mines, "hand"), { targets: [original.slice(0, 2)] });
    g.settle({ triggerOrder: "listed" });
    for (let i = 0; i < 8 && g.state.prompt; i++) {
      expect(g.state.prompt.type).toBe("targets");
      g.playerOne.chooseTargets([[enemy]]);
      g.settle({ triggerOrder: "listed" });
    }
    expect(original.every((id) => g.card(id).zone === "removed")).toBe(true);
    expect(g.card(enemy).damage).toBe(6);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toMatchObject({ type: "token", amount: 2 });
    const action = { type: "chooseLocation" as const, location: "battlefield:1" as const };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    const spawned = g.ids("p1", bomb, "board");
    expect(spawned).toHaveLength(2);
    expect(spawned.every((id) => g.card(id).location === "battlefield:1")).toBe(true);
  });
  it("allows zero and does not offer a token location at turn end", () => {
    const g = setup({ hand: [mines] });
    fund(g, mines);
    g.playerOne.play(g.id("p1", mines, "hand"), { targets: [[]] });
    g.settle({ triggerOrder: "listed" });
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toBeUndefined();
    expect(g.ids("p1", bomb, "board")).toHaveLength(0);
  });
  it("does not count a targeted Bomb banished in response", () => {
    const g = setup({
      hand: [mines, "rad-124-167"],
      board: [
        { cardId: "rad-063-167" },
        { cardId: bomb, location: "battlefield:0" },
        { cardId: bomb, location: "battlefield:0" },
      ],
    });
    const original = g.ids("p1", bomb, "board");
    g.playerOne.move([g.id("p1", "rad-063-167")], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    if (g.state.priority !== "p1") g.pass();
    fund(g, mines);
    g.playerOne.play(g.id("p1", mines, "hand"), { targets: [original] });
    fund(g, "rad-124-167");
    g.playerOne.play(g.id("p1", "rad-124-167", "hand"), { targets: [[original[0]]] });
    g.settle({ triggerOrder: "listed" });
    if (g.state.showdown) {
      g.pass();
      g.pass();
      g.settle({ triggerOrder: "listed" });
    }
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toMatchObject({ type: "token", amount: 1 });
    g.playerOne.chooseLocation("battlefield:1");
    g.settle({ triggerOrder: "listed" });
    expect(g.ids("p1", bomb, "board")).toHaveLength(1);
  });
});
