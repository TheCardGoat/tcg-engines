import { describe, expect, it } from "vitest";

import {
  mage,
  rockbear,
  unit,
  retreat,
  setup,
  settle,
  empower,
} from "../testing/empower-triggers.ts";

describe("only the Mage", () => {
  it("only the Mage that becomes empowered predicts", () => {
    const g = setup({
      board: [{ cardId: mage }, { cardId: mage }],
      deck: [unit, retreat, rockbear],
    });
    empower(g, mage, 2);
    const prompt = g.state.prompt;
    if (prompt?.type !== "inspectDeck") throw new Error("Missing prediction");
    g.playerOne.chooseCards([], { order: prompt.cards });
    settle(g);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
    expect(g.ids("p1", mage, "board").filter((id) => g.state.cards[id].empowered)).toHaveLength(1);
  });
});
