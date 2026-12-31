import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields, resources, settle, fund } from "../testing/repeat.ts";

describe("Feral Strength", () => {
  it.each([false, true])(
    "Feral Strength with Repeat = %s is one play and one chain item",
    (repeated) => {
      const game = new RiftboundTestEngine(
        { p1: { hand: ["sfd-034-221"], board: [...resources(), { cardId: "ogn-219-298" }] } },
        fields,
      );
      const card = game.id("p1", "sfd-034-221"),
        unit = game.id("p1", "ogn-219-298", "board");
      fund(game, "sfd-034-221", repeated);
      game.playerOne.play(card, {
        targets: repeated ? [[unit], [unit]] : [[unit]],
        repeat: repeated ? [0] : [],
      });
      expect(game.state.chain).toHaveLength(1);
      expect(game.state.players.p1.finalized).toBe(1);
      expect(game.state.players.p1.energy).toBe(0);
      settle(game);
      expect(might(game.state, game.state.cards[unit])).toBe(repeated ? 8 : 6);
      expect(game.state.players.p1.played).toBe(1);
      expect(game.state.players.p1.trash.filter((id) => id === card)).toHaveLength(1);
    },
  );
});
