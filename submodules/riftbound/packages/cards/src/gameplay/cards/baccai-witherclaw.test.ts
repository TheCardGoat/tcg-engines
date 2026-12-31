import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";

import {
  claw,
  body,
  order,
  big,
  setup,
  settle,
  activate,
} from "../testing/vendetta-empower-batch.ts";

describe("baccai-witherclaw", () => {
  it.each([false, true])("Witherclaw channels only if Empowered when it dies (%s)", (active) => {
    const g = setup(
        { runeDeck: [body, order, body], board: [{ cardId: claw }] },
        { board: [{ cardId: big, location: "battlefield:0" }] },
      ),
      id = g.id("p1", claw, "board");
    if (active) {
      g.power("p1", body);
      g.power("p1", order);
      activate(g, claw, 1);
      expect(might(g.state, g.state.cards[id])).toBe(6);
    }
    const deck = [...g.state.players.p1.runeDeck];
    g.playerOne.move([id], "battlefield:0");
    settle(g, true);
    expect(g.state.cards[id].zone).toBe("trash");
    expect(g.state.players.p1.runeDeck).toHaveLength(deck.length - (active ? 2 : 0));
    if (active)
      for (const rune of deck.slice(0, 2))
        expect(g.state.cards[rune]).toMatchObject({ zone: "board", ready: false });
  });
});
