import { expectAccelerate } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import { renekton, unit, setup, settle } from "../testing/vendetta-fury-triggers.ts";

describe("renekton-rage-fueled", () => {
  it.each([0, 4, 5])("Renekton damages only enemies here with %i runes", (count) => {
    const game = setup(renekton, count, { board: [{ cardId: unit }] }),
      friendly = game.id("p1", unit, "board");
    game.playerOne.move([game.id("p1", renekton, "board"), friendly], "battlefield:0");
    settle(game);
    const enemies = Object.values(game.state.cards).filter(
      (c) => c.controller === "p2" && c.cardId === unit,
    );
    expect(enemies[0].damage).toBe(count <= 4 ? 2 : 0);
    expect(enemies[1].damage).toBe(0);
    expect(game.state.cards[friendly].damage).toBe(0);
  });
  it("can pay Accelerate to enter ready", () => expectAccelerate("ven-019-166", 6));
});
