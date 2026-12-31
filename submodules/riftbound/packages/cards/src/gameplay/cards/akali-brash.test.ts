import { describe, expect, it } from "vitest";

import {
  akali,
  unit,
  ride,
  retreat,
  setup,
  settle,
  fund,
  cast,
  end,
} from "../testing/anvil-akali-brash.ts";

describe("Akali", () => {
  it("banishes the top card for later play on her second move", () => {
    const g = setup({ hand: [ride], board: [{ cardId: akali }], deck: [unit, unit] });
    const source = g.id("p1", akali),
      top = g.state.players.p1.deck[0];
    g.playerOne.move([source], "battlefield:0");
    g.pass();
    g.pass();
    settle(g);
    cast(g, ride, [[source]], ["p1:base"]);
    settle(g);
    expect(g.state.cards[top].zone).toBe("banished");
    fund(g, unit);
    g.playerOne.play(top);
    settle(g);
    expect(g.state.cards[top].zone).toBe("board");
  });
  it("Akali's Add trigger resolves immediately before reactions and survives a later return", () => {
    const g = setup({ hand: [retreat], board: [{ cardId: akali }], deck: [unit, unit, unit] }),
      source = g.id("p1", akali, "board");
    g.playerOne.move([source], "battlefield:0");
    expect(g.state.players.p1.energy).toBe(1);
    expect(g.state.players.p1.power.universal).toBe(1);
    expect(g.state.chain).toHaveLength(0);
    cast(g, retreat, [[source]]);
    expect(g.state.cards[source].zone).toBe("hand");
    expect(g.state.players.p1.power.universal).toBe(1);
    expect(g.state.players.p1.energy).toBe(1);
  });
  it("Akali's move opportunities refresh each turn", () => {
    const g = setup({
        board: [{ cardId: akali }],
        deck: [unit, unit, unit, unit, unit],
      }),
      source = g.id("p1", akali, "board");
    g.playerOne.move([source], "battlefield:0");
    settle(g);
    g.pass();
    g.pass();
    settle(g);
    end(g);
    end(g);
    expect(g.state.cards[source].movesThisTurn).toBe(0);
    // The ordinary return standard move is a real move; the printed trigger supplies resources again.
    g.playerOne.move([source], "p1:base");
    settle(g);
    expect(g.state.cards[source].movesThisTurn).toBe(1);
    expect(g.state.players.p1.energy).toBe(1);
    expect(g.state.players.p1.power.universal).toBe(1);
    expect(g.ids("p1", unit, "banished")).toHaveLength(0);
  });
});
