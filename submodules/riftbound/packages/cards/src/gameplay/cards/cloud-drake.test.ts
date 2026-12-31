import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const drake = "ven-048-166";
const rune = "ogn-089-298";
const card = "ogn-219-298";

describe("Cloud Drake", () => {
  it("draws a card when played", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [drake],
        deck: [card],
        board: Array.from({ length: 6 }, () => ({ cardId: rune })),
      },
    });
    const top = game.id("p1", card, "deck");
    game.energy("p1", 6);
    game.playerOne.play(game.id("p1", drake, "hand"));
    game.resolveChain();
    expect(game.state.cards[top].zone).toBe("hand");
    expect(game.state.players.p1.deck).toHaveLength(0);
  });
});
