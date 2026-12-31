import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { applyAction, projectGame, suggestedActions } from "../../../../engine/src/index.ts";

import {
  legend,
  realm,
  unit,
  big,
  gear,
  small,
  setup,
  settle,
  add,
  remaining,
} from "../testing/radiance-iron-revenant-realm.ts";

describe("Iron Revenant", () => {
  for (const printing of [legend, "rad-170-167"])
    it.each([unit, gear])("banishes %s to add immediately with " + printing, (paid) => {
      const g = setup({ legend: printing, trash: [paid] });
      const source = g.id("p1", printing, "legend"),
        payment = g.id("p1", paid, "trash");
      add(g, payment, printing);
      expect(g.state.cards[payment].zone).toBe("banished");
      expect(g.state.cards[source].ready).toBe(false);
      expect(g.state.chain).toHaveLength(0);
      expect(remaining(g)).toBe(1);
      expect(g.state.players.p1.power.universal ?? 0).toBe(0);
      expect(projectGame(g.state, "p2").players.p1.permanentPlayPower).toEqual({ universal: 1 });
    });
  it.each([small, gear])("spends its universal Power to play a unit or gear: %s", (cardId) => {
    const g = setup({ legend, trash: [unit], hand: [cardId] });
    add(g, g.id("p1", unit, "trash"));
    g.energy("p1", getGameplayCard(cardId).cost.energy);
    const action = { type: "play" as const, card: g.id("p1", cardId, "hand") };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(remaining(g)).toBe(0);
    expect(g.ids("p1", cardId, "board")).toHaveLength(1);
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
    expect(g.state.cards[source].ready).toBe(true);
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
    g.energy("p1", 3);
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
    g.energy("p1", 3);
    g.playerOne.play(g.id("p1", small, "hand"), { power: ["universal"] });
    settle(g);
    expect(remaining(g)).toBe(0);
    expect(g.state.players.p1.power.universal).toBe(1);
    g.playerOne.endTurn();
    settle(g);
    expect(g.state.players.p1.permanentPlayPower).toEqual({});
  });
  it("expires an unused play-only Power at the end of the turn", () => {
    const g = setup({ legend, trash: [unit] });
    add(g, g.id("p1", unit, "trash"));
    expect(remaining(g)).toBe(1);
    g.playerOne.endTurn();
    settle(g);
    expect(g.state.players.p1.permanentPlayPower).toEqual({});
  });
  it("can Add during a pending Restorationist alternate-cost play", () => {
    const restorer = "rad-120-167",
      g = setup({ legend, hand: [big], trash: [restorer, unit] });
    g.energy("p1", 7);
    g.playerOne.play(g.id("p1", big, "hand"));
    settle(g);
    g.playerOne.chooseTargets([]);
    settle(g);
    const target = g.id("p1", restorer, "chain");
    expect(g.state.prompt).toMatchObject({
      type: "finalizePlay",
      pending: { card: target, cost: { energy: 0, power: 1, domains: ["order"] } },
    });
    g.playerOne.expectFailure({ type: "play", card: target });
    add(g, g.id("p1", unit, "trash"));
    expect(g.state.prompt?.type).toBe("finalizePlay");
    g.playerOne.play(target);
    settle(g);
    expect(g.state.cards[target].zone).toBe("board");
    expect(remaining(g)).toBe(0);
  });
});
