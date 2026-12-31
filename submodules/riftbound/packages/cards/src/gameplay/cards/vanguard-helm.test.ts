import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Vanguard Helm", () => {
  it.each([false, true])(
    "buffs another friendly unit only when the dead unit was buffed: %s",
    (buffed) => {
      const card = "ogn-228-298",
        victimId = "ogn-219-298",
        allyId = "ogn-049-298";
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["ogn-229-298"],
            board: [
              ...resources(),
              { cardId: card },
              { cardId: victimId, buff: buffed ? 1 : 0 },
              { cardId: allyId },
            ],
          },
        },
        fields,
      );
      const victim = game.id("p1", victimId),
        ally = game.id("p1", allyId);
      play(game, "ogn-229-298", [[victim]]);
      settle(game);
      if (buffed) {
        game.playerOne.chooseTargets([[ally]]);
        settle(game);
      }
      expect(game.state.cards[victim].zone).toBe("trash");
      expect(game.state.cards[ally].buff).toBe(buffed ? 1 : 0);
    },
  );
});
