import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, settle, equip } from "../testing/equipment-triggers.ts";

describe("Recurve Bow", () => {
  it.each(["attack", "defend"])(
    "Recurve Bow's %s trigger belongs to its unit and targets an enemy there",
    (role) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            board: [
              ...resources(),
              { cardId: "sfd-016-221" },
              { cardId: "ogn-219-298", location: role === "defend" ? "battlefield:0" : "p1:base" },
            ],
          },
          p2: {
            board: [
              { cardId: "ogn-088-298", location: role === "attack" ? "battlefield:0" : "p2:base" },
              { cardId: "ogn-044-298" },
            ],
          },
        },
        fields,
      );
      const unit = game.id("p1", "ogn-219-298", "board"),
        enemy = game.id("p2", "ogn-088-298"),
        elsewhere = game.id("p2", "ogn-044-298");
      equip(game, game.id("p1", "sfd-016-221"), unit);
      if (role === "defend") {
        game.playerOne.endTurn();
        settle(game);
      }
      game
        .asPlayer(role === "attack" ? "p1" : "p2")
        .move([role === "attack" ? unit : enemy], "battlefield:0");
      expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[elsewhere]] });
      game.playerOne.chooseTargets([[enemy]]);
      expect(game.state.chain[0].source).toMatchObject({ id: unit, cardId: "ogn-219-298" });
      settle(game);
      expect(game.state.cards[enemy].damage).toBe(2);
    },
  );
});
