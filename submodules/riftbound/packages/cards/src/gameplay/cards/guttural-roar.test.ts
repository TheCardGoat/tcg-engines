import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";

import { marauder, roar, setup, settle, activate } from "../testing/vendetta-empower-batch.ts";

describe("guttural-roar", () => {
  it.each([false, true])(
    "Guttural Roar gives the right temporary bonus, empowered=%s",
    (active) => {
      const g = setup({ hand: [roar], board: [{ cardId: marauder }] }),
        id = g.id("p1", marauder, "board");
      if (active) activate(g, marauder, 1);
      g.energy("p1", 2);
      g.playerOne.play(g.id("p1", roar, "hand"), { targets: [[id]] });
      settle(g);
      expect(might(g.state, g.state.cards[id])).toBe(active ? 7 : 4);
      g.playerOne.endTurn();
      settle(g);
      expect(might(g.state, g.state.cards[id])).toBe(active ? 3 : 2);
    },
  );
});
