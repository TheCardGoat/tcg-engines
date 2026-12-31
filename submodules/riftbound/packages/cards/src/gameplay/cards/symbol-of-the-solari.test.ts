import { tied } from "../testing/combat-outcomes.ts";
import { describe, expect, it } from "vitest";

import { settle, attack, damage } from "../testing/combat-outcomes.ts";

describe("recalls both", () => {
  it("recalls both sides only at the tied battlefield, preserves statuses, and heals all units", () => {
    const game = tied(),
      attacker = game.id("p1", "ogn-044-298"),
      defender = game.id("p2", "ogn-049-298");
    const version = game.state.cards[attacker].version;
    attack(game, [attacker]);
    damage(game);
    settle(game);
    expect(game.state.cards[attacker]).toMatchObject({
      location: "p1:base",
      owner: "p2",
      ready: false,
      buff: 1,
      version,
      movesThisTurn: 1,
    });
    expect(game.state.cards[defender]).toMatchObject({
      location: "p2:base",
      stunned: true,
      ready: true,
      damage: 0,
    });
    expect(game.state.cards[game.id("p1", "ogn-219-298", "board")]).toMatchObject({
      location: "battlefield:1",
      damage: 0,
    });
    expect(game.state.battlefields[0].controller).toBeUndefined();
    expect(game.state.players.p1.points).toBe(0);
    expect(
      game.state.events
        .filter((e) => e.type === "recalled")
        .map((e) => e.card)
        .sort(),
    ).toEqual([attacker, defender].sort());
    expect(game.state.events.filter((e) => e.type === "moved")).toHaveLength(1);
  });
});
