import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields } from "../testing/triggers.ts";
describe("Wuju Bladesman, Starter", () => {
  it.each([false, true])(
    "gives a defending friendly unit two Might only when it is alone: %s",
    (alone) => {
      const card = "ogs-019-024",
        defender = "ogn-219-298",
        attacker = "ogn-088-298";
      const game = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: attacker }] },
          p2: {
            legend: card,
            board: [
              { cardId: defender, location: "battlefield:0" },
              ...(alone ? [] : [{ cardId: "ogn-044-298", location: "battlefield:0" as const }]),
            ],
          },
        },
        fields,
      );
      const unit = game.id("p2", defender),
        before = might(game.state, game.state.cards[unit]);
      game.playerOne.move([game.id("p1", attacker)], "battlefield:0");
      expect(might(game.state, game.state.cards[unit])).toBe(before + (alone ? 2 : 0));
    },
  );
});
