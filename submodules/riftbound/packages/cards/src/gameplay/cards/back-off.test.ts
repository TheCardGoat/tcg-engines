import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Back Off", () => {
  it.each([false, true])(
    "stuns a unit and draws only when played from hand: hidden=%s",
    (hidden) => {
      const card = "unl-042-219",
        unit = "ogn-219-298",
        enemy = "ogn-088-298";
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: [card],
            board: [...resources(), { cardId: unit, location: "battlefield:0" }],
          },
          p2: { board: [{ cardId: enemy }] },
        },
        fields,
      );
      const spell = game.id("p1", card),
        target = hidden ? game.id("p1", unit, "board") : game.id("p2", enemy);
      if (hidden) {
        game.power("p1", "ogn-042-298");
        game.playerOne.hide(spell, "battlefield:0");
        game.playerOne.endTurn();
        game.playerTwo.endTurn();
        settle(game);
      }
      const top = game.state.players.p1.deck[0];
      if (hidden) game.playerOne.play(spell, { targets: [[target]] });
      else play(game, card, [[target]]);
      settle(game);
      expect(game.state.cards[target].stunned).toBe(true);
      expect(game.state.players.p1.hand.includes(top)).toBe(!hidden);
    },
  );
});
