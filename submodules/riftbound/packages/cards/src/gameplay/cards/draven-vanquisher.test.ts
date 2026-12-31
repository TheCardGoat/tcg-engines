import { describe, expect, it } from "vitest";

import { might } from "../../../../engine/src/index.ts";

import {
  vanquisher,
  small,
  runes,
  setup,
  settle,
  start,
  fight,
  tokens,
} from "../testing/combat-win-triggers.ts";

describe("Draven, Vanquisher", () => {
  it.each(["p1", "p2"] as const)(
    "can pay Fury on attack or defense (%s) and makes exhausted Gold on a win",
    (player) => {
      const game = setup(
        { board: [{ cardId: player === "p1" ? vanquisher : small }] },
        { board: [{ cardId: player === "p2" ? vanquisher : small, location: "battlefield:0" }] },
      );
      const draven = game.id(player, vanquisher);
      start(game, [game.id("p1", player === "p1" ? vanquisher : small)]);
      const before = might(game.state, game.state.cards[draven]);
      game.power(player, runes.fury);
      game.asPlayer(player).chooseTargets([], { payCost: true });
      expect(might(game.state, game.state.cards[draven])).toBe(before);
      settle(game);
      expect(might(game.state, game.state.cards[draven])).toBe(before + 2);
      fight(game);
      settle(game);
      expect(tokens(game)).toEqual([
        expect.objectContaining({ controller: player, ready: false, location: `${player}:base` }),
      ]);
    },
  );
  it("may decline the paid bonus and still receives Gold for winning", () => {
    const game = setup(
      { board: [{ cardId: vanquisher }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    start(game, [game.id("p1", vanquisher)]);
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
    fight(game);
    settle(game);
    expect(tokens(game)).toHaveLength(1);
  });
});
