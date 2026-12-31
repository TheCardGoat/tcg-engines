import { describe, expect, it } from "vitest";

import { applyAction, keyword, might, suggestedActions } from "../../../../engine/src/index.ts";

import { strikes, unit, big, setup, settle, fund } from "../testing/pride-nazumah-ntofo.ts";

describe("Ntofo Strikes", () => {
  it.each([
    [unit, 2],
    ["ogn-052-298", 3],
    ["ogs-007-024", 4],
  ] as const)(
    "grants Shield then deals the full current Shield, including printed Shield: %s",
    (friendCard, amount) => {
      const g = setup(
        { hand: [strikes], board: [{ cardId: friendCard }] },
        { board: [{ cardId: big }] },
      );
      const friend = g.id("p1", friendCard, "board"),
        enemy = g.id("p2", big, "board");
      fund(g, strikes);
      const action = {
        type: "play" as const,
        card: g.id("p1", strikes, "hand"),
        targets: [[friend], [enemy]],
      };
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      expect(keyword(g.state, g.state.cards[friend], "shield")).toBe(amount);
      expect(g.state.cards[enemy].damage).toBe(amount);
    },
  );
  it("does no linked damage if the friendly target leaves in response", () => {
    const retreat = "ogn-104-298",
      g = setup(
        { hand: [strikes, retreat], board: [{ cardId: unit }] },
        { board: [{ cardId: big }] },
      );
    const friend = g.id("p1", unit, "board"),
      enemy = g.id("p2", big, "board");
    fund(g, strikes);
    g.playerOne.play(g.id("p1", strikes, "hand"), { targets: [[friend], [enemy]] });
    fund(g, retreat);
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[friend]] });
    settle(g);
    expect(g.state.cards[friend].zone).toBe("hand");
    expect(g.state.cards[enemy].damage).toBe(0);
  });
  it("still grants Shield if the enemy target leaves in response", () => {
    const retreat = "ogn-104-298",
      g = setup(
        { hand: [strikes], board: [{ cardId: unit }] },
        { hand: [retreat], board: [{ cardId: big }] },
      );
    const friend = g.id("p1", unit, "board"),
      enemy = g.id("p2", big, "board");
    fund(g, strikes);
    g.playerOne.play(g.id("p1", strikes, "hand"), { targets: [[friend], [enemy]] });
    g.pass();
    fund(g, retreat, "p2");
    g.playerTwo.play(g.id("p2", retreat, "hand"), { targets: [[enemy]] });
    settle(g);
    expect(g.state.cards[enemy].zone).toBe("hand");
    expect(keyword(g.state, g.state.cards[friend], "shield")).toBe(2);
  });
  it("can be played during the opponent's turn in a showdown and increases defending Might", () => {
    const g = setup(
      { board: [{ cardId: unit }] },
      { hand: [strikes], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const attacker = g.id("p1", unit, "board"),
      defender = g.id("p2", unit, "board");
    g.playerOne.move([attacker], "battlefield:0");
    settle(g);
    if (g.state.priority !== "p2") g.pass();
    fund(g, strikes, "p2");
    g.playerTwo.play(g.id("p2", strikes, "hand"), { targets: [[defender], [attacker]] });
    settle(g);
    expect(g.state.cards[attacker].damage).toBe(2);
    expect(might(g.state, g.state.cards[defender])).toBe(6);
  });
});
