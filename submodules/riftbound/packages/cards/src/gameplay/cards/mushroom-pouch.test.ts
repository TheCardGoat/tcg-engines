import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { runeIds, resources, settle } from "../testing/turn-history.ts";

describe("Mushroom Pouch", () => {
  it.each([false, true])(
    "Mushroom Pouch checks a friendly Hidden card at Beginning (hidden=%s)",
    (hidden) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["ogn-057-298"],
            board: [
              ...resources(),
              { cardId: "ogn-101-298" },
              { cardId: "ogn-219-298", location: "battlefield:0" },
            ],
          },
        },
        ["ogn-294-298", "ogn-297-298"],
      );
      if (hidden) {
        game.power("p1", runeIds.calm, 1);
        game.playerOne.hide(game.id("p1", "ogn-057-298"), "battlefield:0");
      }
      const before = game.state.players.p1.hand.length;
      game.playerOne.endTurn();
      settle(game);
      game.playerTwo.endTurn();
      settle(game);
      expect(game.state.players.p1.hand.length - before).toBe(hidden ? 2 : 1);
    },
  );
});
