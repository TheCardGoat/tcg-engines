import { describe, expect, it } from "vitest";
import { might, keyword } from "../../../../engine/src/index.ts";
import { baccai, raider, setup, begin } from "../testing/vendetta-rune-comparison.ts";

describe("forsaken-baccai", () => {
  it.each([0, 1, 2])(
    "compares controlled runes strictly, including exhausted runes (%i)",
    (count) => {
      const g = setup(count);
      begin(g);
      const b = g.state.cards[g.id("p1", baccai, "board")],
        r = g.state.cards[g.id("p1", raider, "board")];
      expect(might(g.state, b)).toBe(count === 0 ? 3 : 2);
      expect(might(g.state, r)).toBe(count === 0 ? 6 : 4);
      expect(keyword(g.state, r, "ganking")).toBe(count === 0 ? 1 : 0);
    },
  );
});
