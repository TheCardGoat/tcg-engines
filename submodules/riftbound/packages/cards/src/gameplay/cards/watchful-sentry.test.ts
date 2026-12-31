import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

describe("Watchful Sentry", () => {
  it("draws a card when it dies", () => {
    const card = "ogn-096-298",
      rune = "ogn-214-298";
    const game = new RiftboundTestEngine({
      p1: {
        hand: ["ogn-229-298"],
        board: [{ cardId: card }, ...Array.from({ length: 6 }, () => ({ cardId: rune }))],
      },
    });
    const sentry = game.id("p1", card, "board"),
      top = game.state.players.p1.deck[0];
    game.energy("p1", 4);
    game.power("p1", rune, 2);
    game.playerOne.play(game.id("p1", "ogn-229-298", "hand"), { targets: [[sentry]] });
    game.resolveChain();
    expect(game.state.cards[sentry].zone).toBe("trash");
    expect(game.state.players.p1.hand).toEqual([top]);
  });
});
