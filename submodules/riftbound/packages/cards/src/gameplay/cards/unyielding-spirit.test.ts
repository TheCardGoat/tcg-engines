import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play } from "../testing/permissions.ts";

describe("Unyielding Spirit", () => {
  it("Unyielding Spirit prevents spell and ability damage including bonuses, but permits explicitly unit-sourced damage", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-009-298", "ogn-145-298", "ogn-260-298"],
          board: [
            ...resources(),
            { cardId: "ogs-001-024" },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-017-298" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      ["ogn-296-298", "ogn-297-298"],
    );
    const enemy = game.id("p2", "ogn-088-298"),
      guard = game.id("p1", "ogn-219-298", "board");
    play(game, "ogn-009-298", [[enemy]]);
    play(game, "ogn-145-298");
    game.resolveChain();
    expect(game.state.cards[enemy].damage).toBe(0);
    game.playerOne.activate(game.id("p1", "ogn-017-298"), 0, { targets: [[enemy]] });
    game.resolveChain();
    expect(game.state.cards[enemy].damage).toBe(0);
    play(game, "ogn-260-298", [[guard], [enemy]]);
    game.resolveChain();
    expect(game.state.cards[enemy].damage).toBe(4);
    game.playerOne.endTurn();
    expect(game.state.preventEffectDamage).toBe(false);
  });
  it("Unyielding Spirit does not prevent combat damage", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-145-298"], board: [...resources(), { cardId: "ogn-088-298" }] },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const attacker = game.id("p1", "ogn-088-298"),
      defender = game.id("p2", "ogn-219-298", "board");
    play(game, "ogn-145-298");
    game.resolveChain();
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.assignDamage([defender]);
    game.playerTwo.assignDamage([attacker]);
    expect(game.state.cards[defender].zone).toBe("trash");
    expect(
      game.state.events.some(
        (event) => event.type === "combatDamage" && event.card === attacker && event.amount === 4,
      ),
    ).toBe(true);
  });
});
