import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
const runes = (n: number, cardId = "ogn-126-298") => Array.from({ length: n }, () => ({ cardId }));
const fields = ["ogn-280-298", "ogn-297-298"];

describe("Garbage Grabber", () => {
  it("recycles exactly three trash cards to the bottom before Garbage Grabber draws", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [...runes(1), { cardId: "ogn-099-298" }],
          trash: ["ogn-219-298", "ogn-049-298", "ogn-088-298"],
        },
      },
      fields,
    );
    game.energy("p1", 1);
    const card = game.id("p1", "ogn-099-298");
    const trash = game.state.players.p1.trash;
    const originalDeck = game.state.players.p1.deck;
    game.playerOne.expectFailure({
      type: "activate",
      card,
      ability: 0,
      costs: [[trash[0], trash[0], trash[1]]],
    });
    game.playerOne.expectFailure({
      type: "activate",
      card,
      ability: 0,
      costs: [trash.slice(0, 2)],
    });
    game.playerOne.activate(card, 0, { costs: [trash] });
    expect(game.state.cards[card].ready).toBe(false);
    expect(game.state.players.p1.trash).toEqual([]);
    expect(game.state.players.p1.deck.slice(0, originalDeck.length)).toEqual(originalDeck);
    expect(new Set(game.state.players.p1.deck.slice(-3))).toEqual(new Set(trash));
    game.resolveChain();
    expect(game.state.players.p1.hand).toEqual([originalDeck[0]]);
  });
});
