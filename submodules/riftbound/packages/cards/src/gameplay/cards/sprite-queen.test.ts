import { describe, expect, it } from "vitest";

import { unit, sprite, setup, cast, end } from "../testing/token-locations.ts";

describe("preserves explicit base instructions", () => {
  it("preserves explicit base instructions on Sprite Queen", () => {
    const game = setup({
      hand: ["unl-084-219"],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    cast(game, "unl-084-219");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[game.id("p1", sprite, "board")]).toMatchObject({
      location: "p1:base",
      ready: true,
    });
  });
  it("creates a new ready Sprite at Beginning while the older Sprite dies", () => {
    const game = setup({ hand: ["unl-084-219"] });
    cast(game, "unl-084-219");
    const first = game.id("p1", sprite, "board");
    expect(game.state.cards[first].ready).toBe(true);
    end(game);
    end(game);
    expect(game.state.cards[first].zone).toBe("removed");
    const next = game.id("p1", sprite, "board");
    expect(next).not.toBe(first);
    expect(game.state.cards[next]).toMatchObject({ ready: true, location: "p1:base" });
    expect(game.ids("p1", sprite, "board")).toHaveLength(1);
  });
});
