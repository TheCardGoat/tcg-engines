import { describe, expect, it } from "vitest";

import { applyAction } from "../../../../engine/src/index.ts";

import {
  unit,
  hidden,
  gold,
  runes,
  setup,
  settle,
  fund,
  end,
} from "../testing/radiance-academy-market-sanctum.ts";

describe("Bandle Scouts' Academy", () => {
  it("plays exhausted Gold at base on each successful hide, without granting a same-turn activation", () => {
    const g = setup({
      hand: [hidden, hidden, hidden],
      board: [
        { cardId: unit, location: "battlefield:0" },
        { cardId: "rad-108-167", location: "battlefield:0" },
      ],
    });
    const cards = g.ids("p1", hidden, "hand");
    g.power("p1", runes.mind, 3);
    for (const card of cards.slice(0, 2)) {
      g.playerOne.hide(card, "battlefield:0");
      settle(g);
    }
    const tokens = g.ids("p1", gold, "board");
    expect(tokens).toHaveLength(2);
    for (const card of tokens) {
      expect(g.state.cards[card]).toMatchObject({ location: "p1:base", ready: false });
      g.playerOne.expectFailure({ type: "activate", card, ability: 0, costs: [[card]] });
    }
    const before = g.state;
    g.playerOne.expectFailure({ type: "hide", card: cards[2], location: "battlefield:0" });
    expect(g.state).toEqual(before);
    end(g);
    end(g);
    g.playerOne.activate(tokens[0], 0, { costs: [[tokens[0]]] });
    expect(g.state.cards[tokens[0]].zone).toBe("removed");
    expect(g.state.players.p1.power.universal).toBe(1);
  });
  it("does not reward hiding at another battlefield or playing from hand", () => {
    const g = setup({
      hand: [hidden, hidden],
      board: [
        { cardId: unit, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:1" },
      ],
    });
    const [first, second] = g.ids("p1", hidden, "hand");
    g.power("p1", runes.mind, 1);
    g.playerOne.hide(first, "battlefield:1");
    settle(g);
    fund(g, hidden);
    g.playerOne.play(second);
    settle(g);
    expect(g.ids("p1", gold, "board")).toHaveLength(0);
  });
  it("awards Gold to the current controller rather than the battlefield owner", () => {
    const g = setup({}, { hand: [hidden], board: [{ cardId: unit, location: "battlefield:0" }] });
    end(g);
    g.power("p2", runes.chaos, 1);
    const action = {
      type: "hide" as const,
      card: g.id("p2", hidden, "hand"),
      location: "battlefield:0" as const,
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
    g.act("p2", action);
    settle(g);
    expect(g.ids("p1", gold, "board")).toHaveLength(0);
    expect(g.ids("p2", gold, "board")).toHaveLength(1);
    expect(g.state.cards[g.id("p2", gold, "board")]).toMatchObject({
      location: "p2:base",
      ready: false,
    });
  });
});
