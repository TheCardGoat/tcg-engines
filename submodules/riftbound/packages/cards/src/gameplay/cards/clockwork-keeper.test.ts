import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, suggestedActions } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, settle } from "../testing/resource-payments.ts";

describe("Clockwork Keeper", () => {
  it.each([false, true])(
    "Clockwork Keeper pays its optional cost only when chosen (%s)",
    (payAdditional) => {
      const game = new RiftboundTestEngine(
        { p1: { hand: ["ogn-044-298"], board: resources() } },
        fields,
      );
      const card = game.id("p1", "ogn-044-298", "hand");
      game.energy("p1", 2);
      game.power("p1", runeIds.calm);
      const suggestions = [...suggestedActions(game.state, "p1")].filter(
        (a) => a.type === "play" && a.card === card,
      );
      expect(suggestions).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ payAdditional: true }),
          expect.objectContaining({ payAdditional: false }),
        ]),
      );
      game.playerOne.play(card, { payAdditional });
      expect(game.state.cards[card].zone).toBe("board");
      expect(game.state.players.p1.energy).toBe(0);
      expect(game.state.players.p1.power.calm).toBe(payAdditional ? 0 : 1);
      expect(game.state.players.p1.hand).toHaveLength(0);
      expect(game.state.chain).toHaveLength(payAdditional ? 1 : 0);
      settle(game);
      expect(game.state.players.p1.hand).toHaveLength(payAdditional ? 1 : 0);
    },
  );
});
