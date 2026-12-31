import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";

import {
  emissary,
  order,
  big,
  setup,
  settle,
  activate,
} from "../testing/vendetta-empower-batch.ts";

describe("noxian-emissary", () => {
  it.each([false, true])(
    "Emissary creates two Recruits only if Empowered when it dies (%s)",
    (active) => {
      const g = setup(
          { board: [{ cardId: emissary }] },
          { board: [{ cardId: big, location: "battlefield:0" }] },
        ),
        id = g.id("p1", emissary, "board");
      if (active) {
        g.power("p1", order);
        activate(g, emissary, 1);
      }
      g.playerOne.move([id], "battlefield:0");
      settle(g, true);
      const tokens = g.ids("p1", "ogn-271-298", "board");
      expect(tokens).toHaveLength(active ? 2 : 0);
      for (const token of tokens) {
        expect(g.state.cards[token]).toMatchObject({ location: "p1:base", ready: false });
        expect(might(g.state, g.state.cards[token])).toBe(1);
      }
    },
  );
});
