import { describe, expect, it } from "vitest";

import { applyAction, projectGame } from "../../../../engine/src/index.ts";

import {
  small,
  unit,
  big,
  discipline,
  id,
  setup,
  settle,
  play,
} from "../testing/unleashed-combat-utility.ts";

describe("Double Trouble", () => {
  it("Double Trouble privately inspects three, reveals only its drawn unit and recycles the rest", () => {
    const game = setup({ hand: [id(32)], deck: [discipline, small, big, unit] });
    const deck = game.state.players.p1.deck;
    play(game, id(32));
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", cards: deck.slice(0, 3) });
    expect(projectGame(game.state, "p2").prompt).not.toHaveProperty("cards");
    game.playerOne.expectFailure({ type: "chooseCards", cards: [deck[0]] });
    game.playerOne.chooseCards([deck[1]]);
    settle(game);
    expect(game.state.players.p1.hand).toContain(deck[1]);
    expect(game.state.players.p1.deck[0]).toBe(deck[3]);
    expect(new Set(game.state.players.p1.deck.slice(1))).toEqual(new Set([deck[0], deck[2]]));
    expect(game.state.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual([
      deck[1],
    ]);
  });
  it("Double Trouble repeats with a fresh inspection and independent serialized choices", () => {
    const game = setup({ hand: [id(32)], deck: [small, discipline, big, unit, small, big] });
    const original = game.state.players.p1.deck;
    game.energy("p1", 2);
    play(game, id(32), { repeat: [0] });
    game.playerOne.chooseCards([original[0]]);
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", cards: original.slice(3, 6) });
    const action = { type: "chooseCards" as const, cards: [original[4]] };
    const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    settle(game);
    expect(restored.ok).toBe(true);
    expect(restored.state).toEqual(game.state);
    expect(game.state.players.p1.hand).toEqual([original[0], original[4]]);
  });
  it("Double Trouble permits declining a unit and handles an empty deck without burnout", () => {
    const game = setup({ hand: [id(32)], deck: [small, big] });
    play(game, id(32));
    game.playerOne.chooseCards([]);
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(0);
    expect(game.state.players.p1.deck).toHaveLength(2);
    const empty = setup({ hand: [id(32)], deck: [] });
    play(empty, id(32));
    expect(empty.state.prompt).toBeUndefined();
    expect(empty.state.events.some((e) => e.type === "burnout")).toBe(false);
  });
});
