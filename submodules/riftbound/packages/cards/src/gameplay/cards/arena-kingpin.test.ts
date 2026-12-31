import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";

import { kingpin, big, setup, settle } from "../testing/unleashed-foundations.ts";

describe("Arena Kingpin", () => {
  it("Arena Kingpin enters ready and can immediately use its exhaust ability", () => {
    const game = setup({ hand: [kingpin], board: [{ cardId: big }] });
    const id = game.id("p1", kingpin),
      target = game.id("p1", big);
    game.playerOne.play(id);
    settle(game);
    expect(game.state.cards[id].ready).toBe(true);
    game.playerOne.activate(id, 0, { targets: [[target]] });
    expect(game.state.cards[id].ready).toBe(false);
    expect(might(game.state, game.state.cards[target])).toBe(4);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(7);
    game.playerOne.endTurn();
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(4);
  });
});
