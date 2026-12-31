import { describe, expect, it } from "vitest";

import { shepherd, sprite, retreat, setup, cast, strength } from "../testing/token-tribe-auras.ts";

describe("Shepherd bonuses", () => {
  it("Shepherd bonuses stack and disappear as a source leaves", () => {
    const game = setup({
      hand: [retreat],
      board: [
        { cardId: shepherd },
        { cardId: shepherd },
        { cardId: sprite, location: "battlefield:0" },
      ],
    });
    const token = game.id("p1", sprite, "board");
    expect(strength(game, token)).toBe(5);
    cast(game, retreat, [[game.id("p1", shepherd, "board")]]);
    expect(strength(game, token)).toBe(4);
  });
});
