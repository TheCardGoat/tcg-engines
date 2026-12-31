import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Darius, Executioner", () => {
  it.each([false, true])(
    "enters ready only with Legion and strengthens another local unit: %s",
    (prior) => {
      const card = "ogn-243-298",
        unit = "ogn-219-298";
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: [card, ...(prior ? ["ogn-040-298"] : [])],
            board: [...resources(), { cardId: unit }],
          },
        },
        fields,
      );
      const ally = game.id("p1", unit, "board"),
        before = might(game.state, game.state.cards[ally]);
      if (prior) {
        play(game, "ogn-040-298");
        settle(game);
      }
      play(game, card);
      settle(game);
      expect(game.state.cards[game.id("p1", card)].ready).toBe(prior);
      expect(might(game.state, game.state.cards[ally])).toBe(before + 1);
    },
  );
});
