import { describe, expect, it } from "vitest";

import { projectGame } from "../../../../engine/src/index.ts";

import { bloom, small, unit, big, setup, settle, cast } from "../testing/xp-abilities.ts";

describe("Scryer's Bloom", () => {
  it("enters exhausted and cannot immediately activate", () => {
    const game = setup({ hand: [bloom] });
    cast(game, bloom);
    const id = game.id("p1", bloom);
    expect(game.state.cards[id].ready).toBe(false);
    game.energy("p1", 1);
    game.playerOne.expectFailure({ type: "activate", card: id, ability: 0, costs: [[id]] });
  });
  it("exhausts then kills itself, predicts two privately, draws, and gains XP", () => {
    const game = setup({ board: [{ cardId: bloom }], deck: [small, unit, big] });
    const id = game.id("p1", bloom),
      deck = game.state.players.p1.deck;
    game.energy("p1", 1);
    game.playerOne.activate(id, 0, { costs: [[id]], costOrder: ["exhaust", 0] });
    settle(game);
    expect(game.state.cards[id].zone).toBe("trash");
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", cards: deck.slice(0, 2) });
    expect(projectGame(game.state, "p2").choiceCards).toBeUndefined();
    game.playerOne.chooseCards([], { order: [deck[1], deck[0]] });
    settle(game);
    expect(game.state.players.p1.hand).toEqual([deck[1]]);
    expect(game.state.players.p1.deck).toEqual([deck[0], deck[2]]);
    expect(game.state.players.p1.xp).toBe(1);
  });
  it("rejects killing the source before paying its exhaust cost", () => {
    const game = setup({ board: [{ cardId: bloom }] });
    game.energy("p1", 1);
    const id = game.id("p1", bloom),
      before = game.state;
    game.playerOne.expectFailure({
      type: "activate",
      card: id,
      ability: 0,
      costs: [[id]],
      costOrder: [0, "exhaust"],
    });
    expect(game.state).toEqual(before);
  });
});
