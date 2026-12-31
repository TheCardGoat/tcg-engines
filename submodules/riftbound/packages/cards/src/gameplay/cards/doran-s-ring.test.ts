import { describe, expect, it } from "vitest";

import { settle, conquer, basic } from "../testing/equipment-triggers.ts";

describe("Doran's Ring", () => {
  it("Doran's Ring completes its required discard before drawing", () => {
    const { game, unit } = basic("sfd-124-221", ["ogn-044-298"]);
    const discarded = game.id("p1", "ogn-044-298", "hand"),
      top = game.state.players.p1.deck[0];
    conquer(game, unit);
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard", min: 1, max: 1 });
    expect(game.state.cards[top].zone).toBe("deck");
    game.playerOne.expectFailure({ type: "chooseCards", cards: [] });
    game.playerOne.chooseCards([discarded]);
    settle(game);
    expect(game.state.cards[discarded].zone).toBe("trash");
    expect(game.state.players.p1.hand).toEqual([top]);
  });
  it("Doran's Ring still draws when there is no card to discard", () => {
    const { game, unit } = basic("sfd-124-221");
    conquer(game, unit);
    expect(game.state.players.p1.hand).toHaveLength(1);
  });
});
