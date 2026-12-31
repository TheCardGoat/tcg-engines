import { describe, expect, it } from "vitest";

import { sentry, unit, setup, settle, cast } from "../testing/unleashed-unit-restrictions.ts";

describe("can leave base", () => {
  it("can leave base but cannot standard-move back, and does not restrict other units", () => {
    const game = setup({
      hand: ["ogn-146-298"],
      board: [{ cardId: sentry }, { cardId: unit, location: "battlefield:0" }],
    });
    const source = game.id("p1", sentry, "board");
    game.playerOne.move([source], "battlefield:0");
    settle(game);
    cast(game, "ogn-146-298", [[source]]);
    game.playerOne.expectFailure({ type: "move", cards: [source], destination: "p1:base" });
    expect(game.state.cards[source].ready).toBe(true);
    game.playerOne.move([game.id("p1", unit, "board")], "p1:base");
  });
});
