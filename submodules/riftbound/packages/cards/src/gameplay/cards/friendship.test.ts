import { describe, expect, it } from "vitest";

import {
  friendship,
  unit,
  bird,
  cat,
  dog,
  poro,
  setup,
  cast,
  strength,
} from "../testing/token-tribe-auras.ts";

describe("counts repeated Birds", () => {
  it("counts repeated Birds once and ignores enemy, hand, and trash tribes", () => {
    const game = setup(
      {
        hand: [friendship, cat],
        trash: [dog],
        board: [{ cardId: unit }, { cardId: bird }, { cardId: bird }],
      },
      { board: [{ cardId: poro }, { cardId: unit }] },
    );
    const target = game.id("p2", unit, "board");
    cast(game, friendship, [[target]]);
    expect(strength(game, target)).toBe(5);
  });
});
