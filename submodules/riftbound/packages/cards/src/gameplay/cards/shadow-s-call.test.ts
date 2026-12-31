import { describe, expect, it } from "vitest";

import { keyword, hasSuggestedAction } from "../../../../engine/src/index.ts";

import {
  shadow,
  unit,
  sprite,
  retreat,
  setup,
  start,
  cast,
  end,
  draws,
} from "../testing/unleashed-draw-recovery.ts";

describe("Shadow's Call", () => {
  it("grants permanent Temporary, draws two, and kills the unit next own Beginning", () => {
    const game = setup({ hand: [shadow], board: [{ cardId: unit }] });
    const target = game.id("p1", unit, "board");
    cast(game, shadow, [[target]]);
    expect(keyword(game.state, game.state.cards[target], "temporary")).toBe(1);
    expect(draws(game)).toBe(2);
    end(game);
    expect(game.state.cards[target].zone).toBe("board");
    end(game);
    expect(game.state.cards[target].zone).toBe("trash");
  });
  it("rejects an already Temporary unit or an enemy", () => {
    const game = setup(
      { hand: [shadow], board: [{ cardId: sprite }] },
      { board: [{ cardId: unit }] },
    );
    game.energy("p1", 2);
    const spell = game.id("p1", shadow, "hand");
    for (const target of [game.id("p1", sprite, "board"), game.id("p2", unit, "board")])
      game.playerOne.expectFailure({ type: "play", card: spell, targets: [[target]] });
    expect(hasSuggestedAction(game.state, "p1", (a) => a.type === "play" && a.card === spell)).toBe(
      false,
    );
  });
  it("still draws when its unit returns to hand in response", () => {
    const game = setup({ hand: [shadow, retreat], board: [{ cardId: unit }] });
    const target = game.id("p1", unit, "board");
    start(game, shadow, [[target]]);
    cast(game, retreat, [[target]]);
    expect(game.state.cards[target].zone).toBe("hand");
    expect(draws(game)).toBe(2);
    expect(keyword(game.state, game.state.cards[target], "temporary")).toBe(0);
  });
});
