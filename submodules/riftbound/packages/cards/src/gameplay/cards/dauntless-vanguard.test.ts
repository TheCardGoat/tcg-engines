import { describe, expect, it } from "vitest";

import { card, unit, setup, fund } from "../testing/spiritforged-units.ts";

describe("Dauntless Vanguard", () => {
  it("Dauntless Vanguard may play to an occupied enemy battlefield but not an open one", () => {
    const game = setup(
      { hand: [card(93)] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    fund(game, card(93));
    const id = game.id("p1", card(93));
    game.playerOne.expectFailure({ type: "play", card: id, location: "battlefield:1" });
    game.playerOne.play(id, { location: "battlefield:0" });
    expect(game.state.cards[id]).toMatchObject({ ready: false, location: "battlefield:0" });
    expect(game.state.showdown?.combat).toBe(true);
  });
});
