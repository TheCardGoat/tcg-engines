import { describe, expect, it } from "vitest";

import { might, projectGame } from "../../../../engine/src/index.ts";

import { pigeons, unit, retreat, setup, cast, strength } from "../testing/token-tribe-auras.ts";

describe("gains the bonus only in", () => {
  it("gains the bonus only in combat, loses it as its ally leaves, and serializes", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: pigeons }, { cardId: unit }] },
      { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
    );
    const source = game.id("p1", pigeons, "board"),
      ally = game.id("p1", unit, "board");
    expect(strength(game, source)).toBe(3);
    game.playerOne.move([source, ally], "battlefield:0");
    expect(strength(game, source)).toBe(5);
    const saved = JSON.parse(JSON.stringify(game.state));
    expect(might(saved, saved.cards[source])).toBe(5);
    expect(projectGame(saved, "p2").showdown).toBeDefined();
    cast(game, retreat, [[ally]]);
    expect(strength(game, source)).toBe(3);
  });
});
