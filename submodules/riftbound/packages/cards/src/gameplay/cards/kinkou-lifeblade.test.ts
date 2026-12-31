import { describe, expect, it } from "vitest";
import { might, keyword } from "../../../../engine/src/index.ts";

import { lifeblade, setup, settle, activate } from "../testing/vendetta-empower-batch.ts";

describe("brutal-hunter", () => {
  it.each([[lifeblade, 2, 4, 5]] as const)(
    "%s gains Might and battlefield movement",
    (card, cost, before, after) => {
      const g = setup({ board: [{ cardId: card, location: "battlefield:0" }] }),
        id = g.id("p1", card, "board"),
        action = { type: "move" as const, cards: [id], destination: "battlefield:1" as const };
      expect(might(g.state, g.state.cards[id])).toBe(before);
      g.playerOne.expectFailure(action);
      activate(g, card, cost);
      expect(might(g.state, g.state.cards[id])).toBe(after);
      expect(keyword(g.state, g.state.cards[id], "ganking")).toBe(1);
      g.act("p1", action);
      settle(g, true);
      expect(g.state.cards[id].location).toBe("battlefield:1");
    },
  );
});
