import { describe, expect, it } from "vitest";

import { might } from "../../../../engine/src/index.ts";

import { unit, id, setup, settle, play } from "../testing/unleashed-combat-utility.ts";

describe("Divining Shells", () => {
  it("Divining Shells Predicts on entry, then pays exhaust and self-kill before its boost", () => {
    const game = setup({ hand: [id(161)], board: [{ cardId: unit }] });
    const top = game.state.players.p1.deck[0];
    play(game, id(161));
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict" });
    game.playerOne.chooseCards([top]);
    settle(game);
    expect(game.state.players.p1.deck.at(-1)).toBe(top);
    const shells = game.id("p1", id(161)),
      target = game.id("p1", unit, "board");
    const action = {
      type: "activate" as const,
      card: shells,
      ability: 0,
      targets: [[target]],
      costs: [[shells]],
    };
    game.playerOne.expectFailure({ ...action, costOrder: [0, "exhaust"] });
    game.act("p1", action);
    expect(game.state.cards[shells].zone).toBe("trash");
    expect(might(game.state, game.state.cards[target])).toBe(4);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(6);
  });
});
