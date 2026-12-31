import { describe, expect, it } from "vitest";
import {
  setup,
  cast,
  discard,
  draws,
  boon,
  hourglass,
  unit,
} from "../testing/unleashed-draw-recovery.ts";

describe("Lunar Boon", () => {
  it("discards one card before drawing two", () => {
    const game = setup({ hand: [boon, hourglass, unit] });
    const discarded = game.id("p1", hourglass, "hand");
    cast(game, boon);
    expect(draws(game)).toBe(0);
    discard(game, discarded);
    expect(game.state.cards[discarded].zone).toBe("trash");
    expect(draws(game)).toBe(2);
  });
});
