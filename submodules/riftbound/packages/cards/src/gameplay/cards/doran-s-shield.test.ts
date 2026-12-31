import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, equip } from "../testing/equipment-keywords.ts";

describe("Doran's Shield", () => {
  it("Doran's Shield requires lethal damage to its unit before a non-Tank defender", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-088-298" }] },
        p2: {
          board: [
            ...resources(),
            { cardId: "sfd-033-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-044-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const attacker = game.id("p1", "ogn-088-298"),
      tank = game.id("p2", "ogn-219-298", "board"),
      other = game.id("p2", "ogn-044-298");
    game.playerOne.endTurn();
    game.resolveChain();
    equip(game, game.id("p2", "sfd-033-221"), tank, "p2");
    game.playerTwo.endTurn();
    game.resolveChain();
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    expect(game.attempt("p1", { type: "assignDamage", order: [other, tank] })).toMatchObject({
      ok: false,
      state: game.state,
    });
    game.playerOne.assignDamage([tank, other]);
    game.playerTwo.assignDamage([attacker]);
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "combatDamage", card: tank, amount: 5 }),
    );
    expect(game.state.cards[tank].zone).toBe("trash");
    expect(game.state.cards[other].zone).toBe("trash");
  });
});
