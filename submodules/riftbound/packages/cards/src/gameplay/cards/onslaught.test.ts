import { describe, expect, it } from "vitest";

import { might } from "../../../../engine/src/index.ts";

import { onslaught, unit, setup, cast } from "../testing/flow.ts";

describe("Onslaught", () => {
  it("Onslaught grants +6 Might", () => {
    const game = setup({ trash: [onslaught], board: [{ cardId: unit }] }),
      target = game.id("p1", unit, "board");
    const card = cast(game, onslaught, "trash", [[target]]);
    expect(game.state.cards[card].zone).toBe("banished");
    expect(might(game.state, game.state.cards[target])).toBe(14);
    game.playerOne.endTurn();
    expect(might(game.state, game.state.cards[target])).toBe(8);
  });
});
