import { describe, expect, it } from "vitest";

import { applyAction } from "../../../../engine/src/index.ts";

import {
  agony,
  caress,
  unit,
  hidden,
  draw,
  setup,
  settle,
  fund,
  hide,
  openReactionWindow,
  nextTurn,
} from "../testing/agony-last-caress.ts";

describe("Agony's Embrace", () => {
  it.each([agony, "rad-175-167"])(
    "draws only for the first friendly facedown play each turn: %s",
    (printing) => {
      const g = setup({
        legend: printing,
        hand: [hidden, hidden, unit],
        board: [{ cardId: unit, location: "battlefield:0" }],
      });
      const cards = g.ids("p1", hidden, "hand");
      for (const card of cards) hide(g, card);
      nextTurn(g);
      nextTurn(g);
      fund(g, unit);
      g.playerOne.play(g.id("p1", unit, "hand"));
      settle(g);
      const before = g.state.players.p1.hand.length;
      g.playerOne.play(cards[0]);
      settle(g);
      expect(g.state.players.p1.hand).toHaveLength(before + 1);
      expect(g.state.prompt).toBeUndefined();
      g.playerOne.play(cards[1]);
      settle(g);
      expect(g.state.players.p1.hand).toHaveLength(before + 1);
    },
  );
  it.each([agony, "rad-175-167"])(
    "draws before discarding off-turn and resets on the next turn: %s",
    (printing) => {
      const g = setup(
        {
          legend: printing,
          hand: [draw, draw],
          board: [{ cardId: unit, location: "battlefield:0" }],
        },
        { hand: [draw] },
      );
      const cards = g.ids("p1", draw, "hand");
      for (const card of cards) hide(g, card);
      nextTurn(g);
      openReactionWindow(g);
      const before = g.state.players.p1.hand.length;
      g.playerOne.play(cards[0]);
      settle(g);
      expect(g.state.players.p1.hand).toHaveLength(before + 3);
      expect(g.state.prompt).toMatchObject({
        type: "cards",
        reason: "discard",
        player: "p1",
        min: 1,
        max: 1,
      });
      const drawn = g.state.players.p1.hand.at(-1)!;
      const action = { type: "chooseCards" as const, cards: [drawn] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      expect(g.state.cards[drawn].zone).toBe("trash");
      expect(g.state.players.p1.hand).toHaveLength(before + 2);
      nextTurn(g);
      const now = g.state.players.p1.hand.length;
      g.playerOne.play(cards[1]);
      settle(g);
      expect(g.state.players.p1.hand).toHaveLength(now + 3);
      expect(g.state.prompt).toBeUndefined();
    },
  );
  it("does not observe an opponent's facedown play or spend its own trigger on it", () => {
    const g = setup(
      { legend: agony, hand: [draw, caress], board: [{ cardId: unit, location: "battlefield:0" }] },
      { hand: [draw], board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    const own = g.id("p1", draw, "hand"),
      enemy = g.id("p2", draw, "hand");
    hide(g, own);
    nextTurn(g);
    hide(g, enemy, "p2");
    nextTurn(g);
    fund(g, caress);
    g.playerOne.play(g.id("p1", caress, "hand"));
    const before = g.state.players.p1.hand.length;
    g.pass();
    g.playerTwo.play(enemy);
    settle(g);
    expect(g.state.players.p1.hand).toHaveLength(before);
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.play(own);
    settle(g);
    expect(g.state.players.p1.hand).toHaveLength(before + 3);
  });
});
