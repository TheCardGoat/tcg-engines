import { describe, expect, it } from "vitest";

import { dredge, setup, cast } from "../testing/flow.ts";

describe("Dredge Up", () => {
  it("Dredge Up draws one", () => {
    const game = setup({ trash: [dredge] }),
      hand = game.state.players.p1.hand.length;
    const card = cast(game, dredge, "trash");
    expect(game.state.cards[card].zone).toBe("banished");
    expect(game.state.players.p1.hand.length).toBe(hand + 1);
  });
});
