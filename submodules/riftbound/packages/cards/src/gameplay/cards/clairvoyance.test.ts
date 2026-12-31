import { describe, expect, it } from "vitest";

import { clairvoyance, setup, settle } from "../testing/vendetta-deck-selection.ts";

describe("Predicts", () => {
  it("Predicts five, reorders kept cards, then draws two", () => {
    const { g, original } = setup(clairvoyance);
    expect(g.state.prompt).toMatchObject({
      type: "inspectDeck",
      cards: original.slice(0, 5),
      max: 5,
    });
    expect(g.state.players.p1.hand).toHaveLength(0);
    g.playerOne.chooseCards(original.slice(0, 2), {
      order: [original[4], original[3], original[2]],
    });
    settle(g);
    expect(g.state.players.p1.hand).toEqual([original[4], original[3]]);
    expect(g.state.players.p1.deck.slice(0, 2)).toEqual([original[2], original[5]]);
    expect(new Set(g.state.players.p1.deck.slice(2))).toEqual(new Set(original.slice(0, 2)));
  });
});
