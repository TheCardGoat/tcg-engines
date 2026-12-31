import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, keyword } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, fund } from "../testing/linked-effects.ts";

describe("returning a unit", () => {
  it("returning a unit clears permanent grants and Retreat channels for its owner", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-069-298", "ogn-104-298"],
          board: [...resources(), { cardId: "ogn-219-298" }],
          runeDeck: [runeIds.chaos],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      rune = game.id("p1", runeIds.chaos, "runeDeck");
    for (const cardId of ["ogn-069-298", "ogn-104-298"]) {
      fund(game, cardId);
      game.playerOne.play(game.id("p1", cardId, "hand"), { targets: [[unit]] });
      game.resolveChain();
    }
    expect(game.state.cards[unit].zone).toBe("hand");
    expect(keyword(game.state, game.state.cards[unit], "temporary")).toBe(0);
    expect(game.state.cards[rune]).toMatchObject({ zone: "board", ready: false });
  });
});
