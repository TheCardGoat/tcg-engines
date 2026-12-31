import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Challenge", () => {
  it("makes the friendly and enemy units deal their Might to one another", () => {
    const card = "ogn-128-298",
      one = "ogn-088-298",
      two = "ogn-049-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [card], board: [...resources(), { cardId: one }] },
        p2: { board: [{ cardId: two }] },
      },
      fields,
    );
    const friendly = game.id("p1", one),
      enemy = game.id("p2", two),
      ownMight = might(game.state, game.state.cards[friendly]),
      enemyMight = might(game.state, game.state.cards[enemy]);
    play(game, card, [[friendly], [enemy]]);
    settle(game);
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "damage", card: friendly, amount: enemyMight }),
    );
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "damage", card: enemy, amount: ownMight }),
    );
  });
});
