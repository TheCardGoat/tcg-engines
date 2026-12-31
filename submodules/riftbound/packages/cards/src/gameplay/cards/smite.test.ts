import { describe, expect, it } from "vitest";

import { smite, kill, big, setup, cast } from "../testing/smite-lotus.ts";

describe("keeps the replacement", () => {
  it("keeps the replacement on a survivor and applies it to a later direct kill", () => {
    const game = setup(
      { hand: [smite, kill] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p2", big);
    cast(game, smite, target);
    expect(game.state.cards[target].damage).toBe(3);
    expect(game.state.cards[target].zone).toBe("board");
    cast(game, kill, target);
    expect(game.state.cards[target].zone).toBe("banished");
  });
});
