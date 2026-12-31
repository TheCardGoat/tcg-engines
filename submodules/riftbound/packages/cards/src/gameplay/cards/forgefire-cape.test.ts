import { describe, expect, it } from "vitest";

import { cape, unit, mech, setup, settle, equip } from "../testing/ornn-equipment.ts";

describe("deals 2 to all", () => {
  it.each(["attack", "defend"])(
    "deals 2 to all enemies here on %s without choosing targets",
    (role) => {
      const game = setup(
        {
          board: [
            { cardId: cape },
            { cardId: unit, location: role === "defend" ? "battlefield:0" : "p1:base" },
          ],
        },
        {
          board: [
            { cardId: mech, location: role === "attack" ? "battlefield:0" : "p2:base" },
            { cardId: "ogn-013-298", location: role === "attack" ? "battlefield:0" : "p2:base" },
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      );
      const holder = game.id("p1", unit, "board"),
        enemies = [game.id("p2", mech), game.id("p2", "ogn-013-298")];
      equip(game, game.id("p1", cape), holder);
      if (role === "defend") {
        game.playerOne.endTurn();
        settle(game);
      }
      game
        .asPlayer(role === "attack" ? "p1" : "p2")
        .move(role === "attack" ? [holder] : enemies, "battlefield:0");
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.chain[0].source.id).toBe(holder);
      settle(game);
      expect(game.state.cards[enemies[0]].damage).toBe(2);
      expect(game.state.cards[enemies[1]].zone).toBe("trash");
      expect(
        game.state.events
          .filter((e) => e.type === "damage" && enemies.includes(e.card ?? ""))
          .map((e) => e.amount),
      ).toEqual([2, 2]);
      expect(game.state.cards[holder].damage).toBe(0);
      expect(game.state.cards[game.id("p2", unit, "board")].damage).toBe(0);
    },
  );
});
