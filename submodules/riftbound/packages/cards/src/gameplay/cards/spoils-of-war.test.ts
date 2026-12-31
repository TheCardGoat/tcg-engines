import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, fund, play, settle } from "../testing/turn-history.ts";

describe("Spoils of War", () => {
  it.each(["p1", "p2"] as const)(
    "Spoils of War discounts only an enemy unit death (victim=%s)",
    (victimPlayer) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["ogn-229-298", "ogn-144-298"],
            board: [...resources(), { cardId: "ogn-219-298" }],
          },
          p2: { board: [{ cardId: "ogn-219-298" }] },
        },
        fields,
      );
      play(game, "ogn-229-298", [[game.id(victimPlayer, "ogn-219-298", "board")]]);
      settle(game);
      fund(game, "ogn-144-298", "p1", 2);
      const action = { type: "play" as const, card: game.id("p1", "ogn-144-298", "hand") };
      if (victimPlayer === "p1") {
        game.playerOne.expectFailure(action);
        game.energy("p1", 2);
      }
      game.act("p1", action);
      settle(game);
      expect(game.state.players.p1.hand).toHaveLength(2);
      expect(game.state.players[victimPlayer].unitsDiedThisTurn).toBe(1);
      game.playerOne.endTurn();
      expect(game.state.players[victimPlayer].unitsDiedThisTurn).toBe(0);
    },
  );
});
