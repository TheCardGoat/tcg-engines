import { describe, expect, it } from "vitest";

import {
  charge,
  unit,
  big,
  setup,
  cast,
  strength,
} from "../testing/unleashed-unit-restrictions.ts";

describe("Heroic Charge boosts", () => {
  it("Heroic Charge boosts the friendly attacker and stuns the enemy at that location", () => {
    const game = setup(
      { hand: [charge], board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const own = game.id("p1", unit, "board"),
      enemy = game.id("p2", big, "board");
    game.playerOne.move([own], "battlefield:0");
    cast(game, charge, [[own], [enemy]]);
    expect(strength(game, own)).toBe(5);
    expect(game.state.cards[enemy].stunned).toBe(true);
  });
});
