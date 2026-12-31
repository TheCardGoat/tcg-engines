import { describe, expect, it } from "vitest";

import {
  small,
  unit,
  big,
  discipline,
  id,
  setup,
  settle,
  fund,
} from "../testing/unleashed-combat-utility.ts";

describe("Downstage Dramatics", () => {
  it("Downstage Dramatics can react and draws once for each paid execution", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: unit }] },
      { hand: [id(61)], deck: [small, big] },
    );
    fund(game, discipline);
    game.playerOne.play(game.id("p1", discipline), { targets: [[game.id("p1", unit, "board")]] });
    if (game.state.priority !== "p2") game.pass();
    game.energy("p2", 4);
    game.playerTwo.play(game.id("p2", id(61)), { repeat: [0] });
    settle(game);
    expect(game.state.players.p2.hand).toEqual([
      game.id("p2", small, "hand"),
      game.id("p2", big, "hand"),
    ]);
  });
});
