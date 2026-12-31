import { describe, expect, it } from "vitest";

import { brittle, gear, runes, setup, settle } from "../testing/flow.ts";

describe("uses Brittle", () => {
  it("uses Brittle Steel's higher Flow Energy cost", () => {
    const game = setup({ trash: [brittle], board: [{ cardId: gear }] }),
      id = game.id("p1", brittle, "trash"),
      target = game.id("p1", gear, "board");
    game.energy("p1", 2);
    game.power("p1", runes.fury);
    game.playerOne.expectFailure({ type: "play", card: id, targets: [[target]] });
    expect(game.state.cards[id].zone).toBe("trash");
    game.energy("p1", 2);
    game.playerOne.play(id, { targets: [[target]] });
    settle(game);
    expect(game.state.cards[target].zone).toBe("trash");
    expect(game.state.cards[id].zone).toBe("banished");
  });
});
