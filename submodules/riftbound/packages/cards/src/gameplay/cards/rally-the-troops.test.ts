import { describe, expect, it } from "vitest";

import { applyAction } from "../../../../engine/src/index.ts";

import {
  rally,
  unit,
  small,
  big,
  setup,
  settle,
  start,
  cast,
  nextTurn,
} from "../testing/turn-spells.ts";

describe("Rally the Troops", () => {
  it("draws once and buffs new units through separate responseable triggers, never existing units or gear", () => {
    const game = setup({ hand: [rally, unit, small, "ogn-098-298"], board: [{ cardId: big }] });
    const initialHand = game.state.players.p1.hand.length;
    cast(game, rally);
    expect(game.state.players.p1.hand.length).toBe(initialHand);
    expect(game.state.cards[game.id("p1", big)].buff).toBe(0);
    start(game, unit);
    const played = game.id("p1", unit, "board");
    expect(game.state.cards[played].buff).toBe(0);
    expect(game.state.chain).toHaveLength(1);
    settle(game);
    expect(game.state.cards[played].buff).toBe(1);
    cast(game, small);
    expect(game.state.cards[game.id("p1", small, "board")].buff).toBe(1);
    cast(game, "ogn-098-298");
    expect(game.state.cards[game.id("p1", "ogn-098-298", "board")].buff).toBe(0);
  });
  it("does not buff an opponent's unit and stops observing at turn end", () => {
    const game = setup({ hand: [rally, unit] }, { hand: [small] });
    cast(game, rally);
    nextTurn(game);
    cast(game, small, [], "p2");
    expect(game.state.cards[game.id("p2", small, "board")].buff).toBe(0);
    expect(game.state.delayedTriggers).toEqual([]);
    nextTurn(game);
    cast(game, unit);
    expect(game.state.cards[game.id("p1", unit, "board")].buff).toBe(0);
  });
  it("a departed unit is not buffed, and multiple observers do not stack ordinary buffs", () => {
    const game = setup({ hand: [rally, rally, unit, small, "ogn-104-298"] });
    cast(game, rally);
    cast(game, rally);
    start(game, unit);
    const departed = game.id("p1", unit, "board");
    settle(game);
    expect(game.state.cards[departed].buff).toBe(1);
    start(game, small);
    const target = game.id("p1", small, "board");
    // Finalize simultaneous triggers without resolving either one.
    if (game.state.prompt?.type === "orderTriggers")
      game.playerOne.orderTriggers(game.state.prompt.ids);
    cast(game, "ogn-104-298", [[target]]);
    expect(game.state.cards[target]).toMatchObject({ zone: "hand", buff: 0 });
  });
  it("serializes a pending Rally trigger without changing its continuation", () => {
    const game = setup({ hand: [rally, unit] });
    cast(game, rally);
    start(game, unit);
    const state = JSON.parse(JSON.stringify(game.state));
    let result = applyAction(state, state.priority, { type: "pass" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    result = applyAction(result.state, result.state.priority, { type: "pass" });
    expect(result.ok).toBe(true);
    settle(game);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
});
