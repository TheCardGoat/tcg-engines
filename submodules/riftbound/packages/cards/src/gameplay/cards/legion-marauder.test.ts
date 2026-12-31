import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";

import { marauder, body, setup, activate } from "../testing/vendetta-empower-batch.ts";

describe("legion-marauder", () => {
  it.each([0, 1])(
    "Marauder accepts alternative cost %i and disallows both afterward",
    (ability) => {
      const g = setup({ board: [{ cardId: marauder }] }),
        id = g.id("p1", marauder, "board");
      if (ability) g.power("p1", body);
      activate(g, marauder, ability ? 0 : 1, ability);
      expect(might(g.state, g.state.cards[id])).toBe(3);
      for (const a of [0, 1]) g.playerOne.expectFailure({ type: "activate", card: id, ability: a });
    },
  );
});
