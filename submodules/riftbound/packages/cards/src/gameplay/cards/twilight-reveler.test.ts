import { describe, expect, it } from "vitest";

import { reveler, unit, setup, settle, attack } from "../testing/vendetta-fury-triggers.ts";

describe("Twilight Reveler", () => {
  it("Twilight Reveler readies another friendly unit in any location", () => {
    const game = setup(reveler, 0, { board: [{ cardId: unit, ready: false }] }),
      target = game.id("p1", unit, "board"),
      self = game.id("p1", reveler, "board");
    attack(game, reveler);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[self]] });
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p2", unit, "board")]],
    });
    game.playerOne.chooseTargets([[target]]);
    settle(game);
    expect(game.state.cards[target].ready).toBe(true);
  });
});
