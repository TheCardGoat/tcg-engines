import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

describe("Progress Day", () => {
  it("draws four cards when played", () => {
    const rune = "ogn-089-298";
    const game = new RiftboundTestEngine({
      p1: { hand: ["ogn-114-298"], board: Array.from({ length: 7 }, () => ({ cardId: rune })) },
    });
    const deck = game.state.players.p1.deck.slice(0, 4);
    game.energy("p1", 6);
    game.power("p1", rune);
    game.playerOne.play(game.id("p1", "ogn-114-298", "hand"));
    game.resolveChain();
    expect(game.state.players.p1.hand).toEqual(deck);
  });
});
