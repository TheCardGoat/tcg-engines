import { describe, expect, it } from "vitest";

import { clash, big, setup, settle } from "../testing/unleashed-foundations.ts";

describe("Clash of Giants", () => {
  it("Clash of Giants deals both units' current Might and can kill both", () => {
    const game = setup({ hand: [clash], board: [{ cardId: big }] }, { board: [{ cardId: big }] });
    const first = game.id("p1", big),
      second = game.id("p2", big);
    game.playerOne.play(game.id("p1", clash), { targets: [[first], [second]] });
    settle(game);
    expect([game.state.cards[first].zone, game.state.cards[second].zone]).toEqual([
      "trash",
      "trash",
    ]);
  });
});
