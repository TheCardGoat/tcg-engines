import { describe, expect, it } from "vitest";

import { card, runes, setup, settle, play } from "../testing/spiritforged-utility.ts";

describe("Poro Snax", () => {
  it("Poro Snax draws on play, then pays Energy, Calm, exhaustion and sacrifice to draw again", () => {
    const game = setup({ hand: [card(46)] });
    play(game, card(46));
    expect(game.state.players.p1.hand).toHaveLength(1);
    const id = game.id("p1", card(46)),
      action = { type: "activate" as const, card: id, ability: 0, costs: [[id]] };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.power("p1", runes.mind);
    game.playerOne.expectFailure(action);
    game.power("p1", runes.calm);
    game.act("p1", action);
    expect(game.state.cards[id].zone).toBe("trash");
    expect(game.state.players.p1.hand).toHaveLength(1);
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(2);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("Poro Snax cannot pay its exhaust cost while exhausted", () => {
    const game = setup({ board: [{ cardId: card(46), ready: false }] });
    game.energy("p1", 1);
    game.power("p1", runes.calm);
    const id = game.id("p1", card(46)),
      before = game.state;
    game.playerOne.expectFailure({ type: "activate", card: id, ability: 0, costs: [[id]] });
    expect(game.state).toEqual(before);
  });
});
