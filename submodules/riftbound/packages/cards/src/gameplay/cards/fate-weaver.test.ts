import { describe, expect, it } from "vitest";

import { projectGame } from "../../../../engine/src/index.ts";

import {
  weaver,
  big,
  discipline,
  kill,
  setup,
  settle,
  cast,
} from "../testing/unleashed-unit-restrictions.ts";

describe("draws only an inspected", () => {
  it("draws only an inspected spell costing at least four and recycles the rest", () => {
    const game = setup({
      hand: [weaver],
      deck: [kill, "ogn-064-298", big, "unl-125-219", discipline],
    });
    const original = game.state.players.p1.deck;
    cast(game, weaver);
    expect(game.state.prompt).toMatchObject({
      type: "inspectDeck",
      cards: original.slice(0, 4),
      options: [original[0]],
      optional: true,
    });
    for (const bad of [original[1], original[2], original[4]])
      game.playerOne.expectFailure({ type: "chooseCards", cards: [bad] });
    const hidden = JSON.stringify(projectGame(game.state, "p2"));
    expect(hidden).not.toContain(JSON.stringify(original[0]));
    game.playerOne.chooseCards([original[0]]);
    settle(game);
    expect(game.state.cards[original[0]].zone).toBe("hand");
    expect(game.state.players.p1.deck[0]).toBe(original[4]);
    expect(game.state.players.p1.cardsDrawnThisTurn).toBe(1);
    expect(game.state.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual([
      original[0],
    ]);
  });
});
