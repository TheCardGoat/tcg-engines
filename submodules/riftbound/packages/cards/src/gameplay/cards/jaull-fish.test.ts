import { describe, expect, it } from "vitest";

import { applyAction, might } from "../../../../engine/src/index.ts";

import {
  card,
  unit,
  big,
  runes,
  setup,
  settle,
} from "../testing/spiritforged-conditional-units.ts";

describe("Jaull-Fish", () => {
  it.each([0, 1, 2, 3, 4])(
    "Jaull-Fish discounts two Energy for each of %i Mighty units",
    (count) => {
      const game = setup(
        { hand: [card(103)], board: Array.from({ length: count }, () => ({ cardId: big })) },
        { board: [{ cardId: big }] },
      );
      const id = game.id("p1", card(103)),
        cost = Math.max(0, 7 - 2 * count);
      game.power("p1", runes.body, 2);
      if (cost) {
        game.energy("p1", cost - 1);
        game.playerOne.expectFailure({ type: "play", card: id });
        game.energy("p1", 1);
      }
      game.playerOne.play(id);
      expect(game.state.players.p1.energy).toBe(0);
      expect(game.state.cards[id].ready).toBe(false);
    },
  );
  it.each([0, 1])("Jaull-Fish evaluates a four-Might unit with %i buff at payment", (buff) => {
    const game = setup({ hand: [card(103)], board: [{ cardId: unit, buff }] });
    game.power("p1", runes.body, 2);
    game.energy("p1", buff ? 5 : 7);
    game.playerOne.play(game.id("p1", card(103)));
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("Jaull-Fish can discount Accelerate Energy to zero but still owes its Power", () => {
    const game = setup({
      hand: [card(103)],
      board: Array.from({ length: 4 }, () => ({ cardId: big })),
    });
    const id = game.id("p1", card(103));
    game.power("p1", runes.body, 2);
    game.playerOne.expectFailure({ type: "play", card: id, accelerate: true });
    game.power("p1", runes.body);
    game.playerOne.play(id, { accelerate: true });
    expect(game.state.cards[id].ready).toBe(true);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("Jaull-Fish uses current equipment Might and preserves payment in JSON continuation", () => {
    const game = setup({ hand: [card(103)], board: [{ cardId: unit }, { cardId: card(161) }] });
    const target = game.id("p1", unit);
    game.power("p1", runes.order);
    game.playerOne.activate(game.id("p1", card(161)), 0, { targets: [[target]] });
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(7);
    game.power("p1", runes.body, 2);
    game.energy("p1", 5);
    const state = game.state,
      action = { type: "play" as const, card: game.id("p1", card(103)) };
    const replay = applyAction(JSON.parse(JSON.stringify(state)), "p1", action);
    game.act("p1", action);
    expect(replay.ok).toBe(true);
    if (replay.ok)
      expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
});
