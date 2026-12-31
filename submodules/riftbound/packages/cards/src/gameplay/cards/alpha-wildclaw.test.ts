import { expectTankAssignment } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import {
  alpha,
  unit,
  discipline,
  setup,
  settle,
  cast,
  strength,
} from "../testing/unleashed-unit-restrictions.ts";

describe("Alpha Wildclaw", () => {
  it("protects a weaker local ally from an opposing targeted spell", () => {
    const game = setup({ hand: [discipline] }, { board: [{ cardId: alpha }, { cardId: unit }] });
    game.energy("p1", 2);
    const spell = game.id("p1", discipline, "hand"),
      target = game.id("p2", unit, "board");
    game.playerOne.expectFailure({ type: "play", card: spell, targets: [[target]] });
    game.playerOne.play(spell, { targets: [[game.id("p2", alpha)]] });
    settle(game);
    expect(game.state.cards[target].zone).toBe("board");
  });
  it("must be assigned combat damage first", () => expectTankAssignment("unl-057-219"));
  it("does not protect units at another location or against friendly effects", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: alpha }, { cardId: unit }] },
      { board: [{ cardId: alpha, location: "battlefield:0" }, { cardId: unit }] },
    );
    const own = game.id("p1", unit, "board");
    cast(game, discipline, [[own]]);
    expect(strength(game, own)).toBe(6);
    expect(game.state.cards[game.id("p2", unit, "board")].zone).toBe("board");
    // A new spell to the remote enemy is legal.
    const other = setup(
      { hand: [discipline] },
      { board: [{ cardId: alpha, location: "battlefield:0" }, { cardId: unit }] },
    );
    cast(other, discipline, [[other.id("p2", unit, "board")]]);
    expect(strength(other, other.id("p2", unit, "board"))).toBe(6);
  });
});
