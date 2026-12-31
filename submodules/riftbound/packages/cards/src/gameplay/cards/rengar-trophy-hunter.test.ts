import { describe, expect, it } from "vitest";

import { rengar, unit, discipline, setup, fund, priority, cast } from "../testing/ambush.ts";

describe("Rengar's expanded Ambush", () => {
  it("can react into an enemy-occupied field without a friendly unit", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: unit, location: "battlefield:0" }] },
      { hand: [rengar] },
    );
    cast(game, discipline, [[game.id("p1", unit, "board")]]);
    priority(game, "p2");
    fund(game, rengar, "p2");
    const id = game.id("p2", rengar);
    game.playerTwo.play(id, { location: "battlefield:0" });
    expect(game.state.cards[id]).toMatchObject({
      zone: "board",
      location: "battlefield:0",
      ready: false,
    });
  });
  it("cannot use the expanded permission at an empty battlefield", () => {
    const game = setup({ hand: [rengar] });
    fund(game, rengar);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", rengar),
      location: "battlefield:0",
    });
  });
});
