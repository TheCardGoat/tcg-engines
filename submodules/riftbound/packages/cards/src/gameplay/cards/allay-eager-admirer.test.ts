import { expectDeflectPayment } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import {
  allay,
  unit,
  discipline,
  runes,
  setup,
  settle,
  strength,
} from "../testing/token-tribe-auras.ts";

describe("Allay, Eager Admirer", () => {
  it("requires Deflect payment for itself", () => expectDeflectPayment("unl-041-219"));
  it("charges an opponent the aura's Deflect Power", () => {
    const game = setup(
      { hand: [discipline] },
      {
        board: [
          { cardId: allay, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    const target = game.id("p2", unit, "board"),
      spell = game.id("p1", discipline, "hand");
    game.energy("p1", 2);
    game.playerOne.expectFailure({ type: "play", card: spell, targets: [[target]] });
    game.power("p1", runes.calm, 1);
    game.playerOne.play(spell, { targets: [[target]] });
    settle(game);
    expect(strength(game, target)).toBe(6);
  });
});
