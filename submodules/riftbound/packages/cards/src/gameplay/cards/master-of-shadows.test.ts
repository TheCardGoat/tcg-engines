import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
const legend = "ven-143-166",
  lacerate = "ven-127-166",
  unit = "ogn-044-298",
  order = "ogn-214-298",
  mel = "ven-110-166",
  spell = "ogn-058-298";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        legend,
        ...p1,
        board: [...Array.from({ length: 8 }, () => ({ cardId: order })), ...(p1.board ?? [])],
      },
      p2: { legend, ...p2 },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function flow(g: RiftboundTestEngine) {
  g.playerOne.energy(4);
  g.playerOne.power(order, 2);
  g.playerOne.play(g.id("p1", lacerate, "trash"), { targets: [[g.id("p2", unit, "board")]] });
  g.settle({ triggerOrder: "listed" });
}
function activate(g: RiftboundTestEngine) {
  const id = g.id("p1", legend, "legend"),
    action = { type: "activate" as const, card: id, ability: 0, costs: [[id]] };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  expect(g.card(id)).toMatchObject({ empowered: false, ready: false });
  g.settle({ triggerOrder: "listed" });
}
describe("Master of Shadows", () => {
  it("empowers after its controller's owned Flow spell is banished", () => {
    const g = setup({ trash: [lacerate] }, { board: [{ cardId: unit }] });
    flow(g);
    expect(g.card(g.id("p1", legend, "legend")).empowered).toBe(true);
    expect(g.card(g.id("p2", legend, "legend")).empowered).toBeFalsy();
  });
  it("observes a banish paid as an activation cost", () => {
    const drive = "sfd-090-221",
      mind = "ogn-089-298";
    const g = setup({ board: [{ cardId: drive }, { cardId: mind }] });
    g.playerOne.energy(3);
    g.playerOne.power(mind);
    const id = g.id("p1", drive, "board");
    g.playerOne.activate(id, 1, { costs: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("banished");
    expect(g.card(g.id("p1", legend, "legend")).empowered).toBe(true);
  });
  it.each([unit, "ogn-271-298"])(
    "checks ownership and excludes tokens when banishing %s",
    (card) => {
      const g = setup(
        { hand: [spell], board: [{ cardId: mel }] },
        { board: [{ cardId: card, owner: "p1", location: "battlefield:0" }] },
      );
      g.playerOne.activate(g.id("p1", mel, "board"), 0, { costs: [[g.id("p1", spell, "hand")]] });
      g.settle({ triggerOrder: "listed" });
      const target = Object.values(g.state.cards).find(
        (c) => c.cardId === card && c.controller === "p2",
      )!;
      g.playerOne.chooseTargets([[target.id]]);
      g.settle({ triggerOrder: "listed" });
      expect(!!g.card(g.id("p1", legend, "legend")).empowered).toBe(card === unit);
    },
  );
  it("requires Empowered status to activate", () => {
    const g = setup();
    g.playerOne.expectFailure({ type: "activate", card: g.id("p1", legend, "legend"), ability: 0 });
  });
  it("draws even when no card can be discarded", () => {
    const g = setup({ trash: [lacerate], hand: [] }, { board: [{ cardId: unit }] });
    flow(g);
    activate(g);
    expect(g.playerOne.state.hand).toHaveLength(1);
  });
  it("discards before drawing, with Disempower and exhaustion paid upfront", () => {
    const g = setup({ trash: [lacerate], hand: [spell, unit] }, { board: [{ cardId: unit }] });
    flow(g);
    activate(g);
    expect(g.state.prompt?.type).toBe("cards");
    const id = g.id("p1", spell, "hand");
    g.playerOne.chooseCards([id]);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("trash");
    expect(g.playerOne.state.hand).toHaveLength(2);
  });
  it("does not trigger for either legend when a player banishes an opponent's card", () => {
    const g = setup(
      { hand: [spell], board: [{ cardId: mel }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    g.playerOne.activate(g.id("p1", mel, "board"), 0, { costs: [[g.id("p1", spell, "hand")]] });
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseTargets([[g.id("p2", unit, "board")]]);
    g.settle({ triggerOrder: "listed" });
    for (const player of ["p1", "p2"] as const)
      expect(g.card(g.id(player, legend, "legend")).empowered).toBeFalsy();
  });
});
