import { describe, expect, it } from "vitest";

import {
  pixie,
  sprite,
  retreat,
  setup,
  settle,
  cast,
  strength,
} from "../testing/token-tribe-auras.ts";

describe("updates as a Sprite", () => {
  it("updates as a Sprite moves to its battlefield and leaves", () => {
    const game = setup({
      hand: [retreat],
      board: [{ cardId: pixie, location: "battlefield:0" }, { cardId: sprite }],
    });
    const source = game.id("p1", pixie, "board"),
      token = game.id("p1", sprite, "board");
    expect(strength(game, source)).toBe(2);
    game.playerOne.move([token], "battlefield:0");
    settle(game);
    expect(strength(game, source)).toBe(3);
    cast(game, retreat, [[token]]);
    expect(strength(game, source)).toBe(2);
  });
});
