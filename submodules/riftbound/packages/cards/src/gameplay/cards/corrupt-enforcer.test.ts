import { describe, expect, it } from "vitest";

import {
  enforcer,
  unit,
  small,
  setup,
  settle,
  start,
  fight,
} from "../testing/combat-win-triggers.ts";

describe("Corrupt Enforcer", () => {
  it("discards on entering a battlefield and draws only after winning combat", () => {
    const game = setup(
      { hand: [unit], board: [{ cardId: enforcer }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const discarded = game.id("p1", unit, "hand");
    start(game, [game.id("p1", enforcer)]);
    game.playerOne.chooseCards([discarded]);
    settle(game);
    expect(game.state.cards[discarded].zone).toBe("trash");
    fight(game);
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(1);
  });
});
