import { describe, expect, it } from "vitest";

import { applyAction, might } from "../../../../engine/src/index.ts";

import { realm, unit, big, order, setup, settle } from "../testing/radiance-iron-revenant-realm.ts";

describe("Realm of Death", () => {
  it("applies both Might changes before simultaneous fight damage", () => {
    const g = setup({ hand: [realm], board: [{ cardId: unit }] }, { board: [{ cardId: big }] });
    const enemy = g.id("p2", big, "board"),
      ally = g.id("p1", unit, "board");
    g.energy("p1", 2);
    g.power("p1", order);
    g.playerOne.play(g.id("p1", realm, "hand"), { targets: [[enemy], [ally]] });
    settle(g);
    expect(g.state.cards[enemy].zone).toBe("trash");
    expect(g.state.cards[ally].zone).toBe("trash");
  });
  it("expires the surviving unit's Might reduction at turn end", () => {
    const g = setup(
      { hand: [realm], board: [{ cardId: "rad-129-167" }] },
      { board: [{ cardId: big }] },
    );
    const enemy = g.id("p2", big, "board"),
      ally = g.id("p1", "rad-129-167", "board");
    g.energy("p1", 2);
    g.power("p1", order);
    g.playerOne.play(g.id("p1", realm, "hand"), { targets: [[enemy], [ally]] });
    settle(g);
    expect(g.state.cards[ally].zone).toBe("trash");
    expect(g.state.cards[enemy].damage).toBe(3);
    expect(might(g.state, g.state.cards[enemy])).toBe(6);
    g.playerOne.endTurn();
    settle(g);
    expect(might(g.state, g.state.cards[enemy])).toBe(8);
    expect(g.state.cards[enemy].damage).toBe(0);
  });
  it("still strengthens a valid friendly target if its enemy target leaves in response", () => {
    const g = setup(
      { hand: [realm], board: [{ cardId: unit }] },
      { hand: ["ogn-104-298"], board: [{ cardId: big }, { cardId: "ogn-089-298" }] },
    );
    const enemy = g.id("p2", big, "board"),
      ally = g.id("p1", unit, "board");
    g.energy("p1", 2);
    g.power("p1", order);
    g.playerOne.play(g.id("p1", realm, "hand"), { targets: [[enemy], [ally]] });
    g.pass();
    g.energy("p2", 1);
    g.playerTwo.play(g.id("p2", "ogn-104-298", "hand"), { targets: [[enemy]] });
    settle(g);
    expect(g.state.cards[enemy].zone).toBe("hand");
    expect(g.state.cards[ally].damage).toBe(0);
    expect(might(g.state, g.state.cards[ally])).toBe(6);
  });
  it("uses zero damage when the enemy's modified Might is below zero", () => {
    const g = setup(
      { hand: [realm], board: [{ cardId: unit }] },
      { board: [{ cardId: "ven-t04" }] },
    );
    const enemy = g.id("p2", "ven-t04", "board"),
      ally = g.id("p1", unit, "board");
    g.energy("p1", 2);
    g.power("p1", order);
    const action = {
      type: "play" as const,
      card: g.id("p1", realm, "hand"),
      targets: [[enemy], [ally]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[enemy].zone).toBe("removed");
    expect(g.state.cards[ally]).toMatchObject({ zone: "board", damage: 0 });
    expect(might(g.state, g.state.cards[ally])).toBe(6);
  });
});
