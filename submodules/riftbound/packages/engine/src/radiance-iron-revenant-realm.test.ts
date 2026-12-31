import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame, suggestedActions } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const legend = "rad-143-167",
  realm = "rad-144-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  gear = "rad-123-167",
  small = "rad-131-167",
  order = "ogn-214-298";
const runes = [order, "ogn-007-298", "ogn-042-298", "ogn-089-298", "ogn-126-298", "ogn-166-298"];
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...runes.flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId }))),
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function add(g: RiftboundTestEngine, payment: string, printing = legend) {
  const action = {
    type: "activate" as const,
    card: g.id("p1", printing, "legend"),
    ability: 0,
    costs: [[payment]],
  };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
}
const remaining = (g: RiftboundTestEngine) => g.playerOne.state.permanentPlayPower?.universal ?? 0;
describe("Iron Revenant", () => {
  for (const printing of [legend, "rad-170-167"])
    it.each([unit, gear])("banishes %s to add immediately with " + printing, (paid) => {
      const g = setup({ legend: printing, trash: [paid] });
      const source = g.id("p1", printing, "legend"),
        payment = g.id("p1", paid, "trash");
      add(g, payment, printing);
      expect(g.card(payment).zone).toBe("banished");
      expect(g.card(source).ready).toBe(false);
      expect(g.state.chain).toHaveLength(0);
      expect(remaining(g)).toBe(1);
      expect(g.playerOne.state.power.universal ?? 0).toBe(0);
      expect(projectGame(g.state, "p2").players.p1.permanentPlayPower).toEqual({ universal: 1 });
    });
  it.each([small, gear])("spends its universal Power to play a unit or gear: %s", (cardId) => {
    const g = setup({ legend, trash: [unit], hand: [cardId] });
    add(g, g.id("p1", unit, "trash"));
    g.playerOne.energy(getGameplayCard(cardId).cost.energy);
    const action = { type: "play" as const, card: g.id("p1", cardId, "hand") };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(remaining(g)).toBe(0);
    expect(g.ids("p1", cardId, "board")).toHaveLength(1);
    expect(
      projectGame(g.state, "p2")
        .events.filter((e) => e.type === "resourcesSpent")
        .at(-1)?.payment,
    ).toContainEqual({ pool: "permanentPlay", resource: "universal", amount: 1 });
  });
  it("rejects spells, board objects, and an opponent's trash as payment", () => {
    const g = setup({ legend, trash: [realm], board: [{ cardId: unit }] }, { trash: [unit] });
    const source = g.id("p1", legend, "legend");
    for (const payment of [
      g.id("p1", realm, "trash"),
      g.id("p1", unit, "board"),
      g.id("p2", unit, "trash"),
    ])
      g.playerOne.expectFailure({ type: "activate", card: source, ability: 0, costs: [[payment]] });
    expect(g.card(source).ready).toBe(true);
    expect(remaining(g)).toBe(0);
  });
  it("cannot spend the Power on spells or activated unit and gear abilities", () => {
    const g = setup(
      {
        legend,
        trash: [unit],
        hand: ["ogn-024-298", unit],
        board: [{ cardId: "rad-021-167" }, { cardId: "sfd-090-221" }],
      },
      { board: [{ cardId: unit }] },
    );
    add(g, g.id("p1", unit, "trash"));
    g.playerOne.energy(3);
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", "ogn-024-298", "hand"),
      targets: [[g.id("p2", unit, "board")]],
    });
    g.playerOne.expectFailure({
      type: "activate",
      card: g.id("p1", "rad-021-167", "board"),
      ability: 0,
      costs: [[g.id("p1", unit, "hand")]],
    });
    const drive = g.id("p1", "sfd-090-221", "board");
    g.playerOne.expectFailure({ type: "activate", card: drive, ability: 1, costs: [[drive]] });
    expect(remaining(g)).toBe(1);
  });
  it("prefers its restricted Power over ordinary universal Power and expires unused Power", () => {
    const g = setup({ legend, trash: [unit], hand: [small], board: [{ cardId: "unl-t05" }] });
    const gold = g.id("p1", "unl-t05", "board");
    g.playerOne.activate(gold, 0, { costs: [[gold]] });
    add(g, g.id("p1", unit, "trash"));
    g.playerOne.energy(3);
    g.playerOne.play(g.id("p1", small, "hand"), { power: ["universal"] });
    g.settle({ triggerOrder: "listed" });
    expect(remaining(g)).toBe(0);
    expect(g.playerOne.state.power.universal).toBe(1);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.permanentPlayPower).toEqual({});
  });
  it("expires an unused play-only Power at the end of the turn", () => {
    const g = setup({ legend, trash: [unit] });
    add(g, g.id("p1", unit, "trash"));
    expect(remaining(g)).toBe(1);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.permanentPlayPower).toEqual({});
  });
  it("can Add during a pending Restorationist alternate-cost play", () => {
    const restorer = "rad-120-167",
      g = setup({ legend, hand: [big], trash: [restorer, unit] });
    g.playerOne.energy(7);
    g.playerOne.play(g.id("p1", big, "hand"));
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseTargets([]);
    g.settle({ triggerOrder: "listed" });
    const target = g.id("p1", restorer, "chain");
    expect(g.state.prompt).toMatchObject({
      type: "finalizePlay",
      pending: { card: target, cost: { energy: 0, power: 1, domains: ["order"] } },
    });
    g.playerOne.expectFailure({ type: "play", card: target });
    add(g, g.id("p1", unit, "trash"));
    expect(g.state.prompt?.type).toBe("finalizePlay");
    g.playerOne.play(target);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).zone).toBe("board");
    expect(remaining(g)).toBe(0);
  });
});
describe("Realm of Death", () => {
  it("applies both Might changes before simultaneous fight damage", () => {
    const g = setup({ hand: [realm], board: [{ cardId: unit }] }, { board: [{ cardId: big }] });
    const enemy = g.id("p2", big, "board"),
      ally = g.id("p1", unit, "board");
    g.playerOne.energy(2);
    g.playerOne.power(order);
    g.playerOne.play(g.id("p1", realm, "hand"), { targets: [[enemy], [ally]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(enemy).zone).toBe("trash");
    expect(g.card(ally).zone).toBe("trash");
  });
  it("expires the surviving unit's Might reduction at turn end", () => {
    const g = setup(
      { hand: [realm], board: [{ cardId: "rad-129-167" }] },
      { board: [{ cardId: big }] },
    );
    const enemy = g.id("p2", big, "board"),
      ally = g.id("p1", "rad-129-167", "board");
    g.playerOne.energy(2);
    g.playerOne.power(order);
    g.playerOne.play(g.id("p1", realm, "hand"), { targets: [[enemy], [ally]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(ally).zone).toBe("trash");
    expect(g.card(enemy).damage).toBe(3);
    expect(g.might(enemy)).toBe(6);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.might(enemy)).toBe(8);
    expect(g.card(enemy).damage).toBe(0);
  });
  it("still strengthens a valid friendly target if its enemy target leaves in response", () => {
    const g = setup(
      { hand: [realm], board: [{ cardId: unit }] },
      { hand: ["ogn-104-298"], board: [{ cardId: big }, { cardId: "ogn-089-298" }] },
    );
    const enemy = g.id("p2", big, "board"),
      ally = g.id("p1", unit, "board");
    g.playerOne.energy(2);
    g.playerOne.power(order);
    g.playerOne.play(g.id("p1", realm, "hand"), { targets: [[enemy], [ally]] });
    g.pass();
    g.playerTwo.energy(1);
    g.playerTwo.play(g.id("p2", "ogn-104-298", "hand"), { targets: [[enemy]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(enemy).zone).toBe("hand");
    expect(g.card(ally).damage).toBe(0);
    expect(g.might(ally)).toBe(6);
  });
  it("uses zero damage when the enemy's modified Might is below zero", () => {
    const g = setup(
      { hand: [realm], board: [{ cardId: unit }] },
      { board: [{ cardId: "ven-t04" }] },
    );
    const enemy = g.id("p2", "ven-t04", "board"),
      ally = g.id("p1", unit, "board");
    g.playerOne.energy(2);
    g.playerOne.power(order);
    const action = {
      type: "play" as const,
      card: g.id("p1", realm, "hand"),
      targets: [[enemy], [ally]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(enemy).zone).toBe("removed");
    expect(g.card(ally)).toMatchObject({ zone: "board", damage: 0 });
    expect(g.might(ally)).toBe(6);
  });
});
