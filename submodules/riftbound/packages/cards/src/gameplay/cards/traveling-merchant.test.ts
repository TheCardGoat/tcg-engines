import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields } from "../testing/movement.ts";

describe("Traveling Merchant", () => {
  it("Traveling Merchant's movement trigger resolves before an empty battlefield showdown", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-049-298"], board: [{ cardId: "ogn-185-298" }] } },
      fields,
    );
    const merchant = game.id("p1", "ogn-185-298"),
      discarded = game.id("p1", "ogn-049-298", "hand");
    game.playerOne.move([merchant], "battlefield:0");
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.showdown).toBeUndefined();
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard" });
    game.playerOne.chooseCards([discarded]);
    expect(game.state.cards[discarded].zone).toBe("trash");
    expect(game.state.players.p1.hand).toHaveLength(1);
    expect(game.state.showdown).toMatchObject({ location: "battlefield:0", combat: false });
  });
});
