import { describe, expect, it } from "vitest";

import { applyAction, might } from "../../../../engine/src/index.ts";

import {
  song,
  encore,
  unit,
  big,
  recruit,
  runes,
  setup,
  settle,
  discountAction,
  fund,
} from "../testing/songstress-encore.ts";

describe("Encore", () => {
  it.each([
    [0, 1],
    [0, 2],
    [0, 3],
    [1, 2],
    [1, 3],
    [2, 3],
  ])(
    "executes the distinct pair %s,%s in printed order with independent targets and choices",
    (first, second) => {
      const modes = [first, second],
        g = setup(
          {
            hand: [encore],
            deck: [unit, "rad-123-167", unit],
            board: [{ cardId: unit, location: "battlefield:0" }],
          },
          { board: [{ cardId: big }] },
        );
      const friend = g.id("p1", unit, "board"),
        enemy = g.id("p2", big, "board"),
        top = g.state.players.p1.deck[0],
        third = g.state.players.p1.deck[2];
      const targets = modes.flatMap((mode) =>
        mode === 0 ? [[enemy]] : mode === 2 ? [[friend, enemy]] : [],
      );
      fund(g, encore);
      g.playerOne.play(g.id("p1", encore, "hand"), { modes, targets });
      settle(g);
      let tokens = 0;
      for (let i = 0; i < 10 && g.state.prompt; i++) {
        const prompt = g.state.prompt;
        if (prompt.type === "token") {
          g.playerOne.chooseLocation(tokens++ === 0 ? "p1:base" : "battlefield:0");
        } else if (prompt.type === "inspectDeck") {
          const action = { type: "chooseCards" as const, cards: [top] };
          expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
          g.act("p1", action);
        } else throw new Error(`Unexpected ${prompt.type}`);
        settle(g);
      }
      expect(g.state.cards[enemy].damage).toBe(modes.includes(0) ? 2 : 0);
      expect(g.ids("p1", recruit, "board")).toHaveLength(modes.includes(1) ? 2 : 0);
      expect(might(g.state, g.state.cards[friend])).toBe(modes.includes(2) ? 5 : 4);
      if (modes.includes(3)) {
        expect(g.state.cards[top].zone).toBe("hand");
        expect(g.state.players.p1.deck[0]).toBe(third);
      }
      expect(g.state.prompt).toBeUndefined();
    },
  );
  it("requires exactly two different modes in printed order", () => {
    const g = setup({ hand: [encore] }, { board: [{ cardId: big }] });
    fund(g, encore);
    for (const modes of [[0], [0, 0], [2, 0], [0, 4], [0, 1, 2]])
      g.playerOne.expectFailure({
        type: "play",
        card: g.id("p1", encore, "hand"),
        modes,
        targets: [[g.id("p2", big, "board")], []],
      });
  });
  it("repeats the full pair with independent targets while paying Songstress only once", () => {
    const repeater = "sfd-078-221",
      g = setup(
        {
          legend: song,
          hand: [encore],
          board: [{ cardId: repeater }, ...Array.from({ length: 3 }, () => ({ cardId: unit }))],
        },
        { board: [{ cardId: big }] },
      );
    g.power("p1", runes.order);
    g.playerOne.activate(g.id("p1", repeater, "board"), 0);
    settle(g);
    const paid = g.ids("p1", unit, "board"),
      enemy = g.id("p2", big, "board");
    g.energy("p1", 4);
    g.power("p1", runes.mind, 2);
    const action = {
      ...discountAction(g, paid),
      repeat: [0],
      modes: [0, 2, 0, 2],
      targets: [[enemy], [paid[0]], [enemy], [paid[0]]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[enemy].damage).toBe(4);
    expect(might(g.state, g.state.cards[paid[0]])).toBe(6);
    expect(g.state.players.p1.energy).toBe(0);
    expect(paid.every((card) => !g.state.cards[card].ready)).toBe(true);
  });
});
