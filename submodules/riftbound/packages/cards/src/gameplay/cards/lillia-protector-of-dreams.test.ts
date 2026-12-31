import { describe, expect, it } from "vitest";

import {
  lillia,
  unit,
  sprite,
  burst,
  setup,
  cast,
  one,
  end,
  strength,
  key,
} from "../testing/token-tribe-auras.ts";

describe("Lillia", () => {
  it("Lillia gains +1 per played token unit, grants Tank across locations, and expires only the bonus", () => {
    const game = setup({ hand: [burst], board: [{ cardId: lillia, location: "battlefield:0" }] });
    const source = game.id("p1", lillia, "board");
    cast(game, burst);
    expect(strength(game, source)).toBe(6);
    const tokens = Object.values(game.state.cards).filter((c) => c.cardId === sprite);
    expect(tokens).toHaveLength(2);
    for (const token of tokens) expect(key(game, token.id, "tank")).toBe(1);
    expect(key(game, source, "tank")).toBe(0);
    end(game);
    expect(strength(game, source)).toBe(4);
    for (const token of tokens) expect(key(game, token.id, "tank")).toBe(1);
  });
  it("Lillia ignores non-token units and enemy token plays", () => {
    const game = setup({ hand: [unit], board: [{ cardId: lillia }] }, { hand: [burst] });
    cast(game, unit);
    end(game);
    cast(game, burst, [], "p2");
    expect(strength(game, game.id("p1", lillia, "board"))).toBe(4);
    for (const c of Object.values(game.state.cards).filter((c) => c.cardId === sprite))
      expect(key(game, c.id, "tank")).toBe(0);
  });
  it("Tank granted by Lillia constrains combat assignment", () => {
    const game = setup(
      { board: [{ cardId: "ogn-088-298" }] },
      {
        board: [
          { cardId: lillia },
          { cardId: sprite, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    game.playerOne.move([game.id("p1", "ogn-088-298", "board")], "battlefield:0");
    one(game);
    const token = game.id("p2", sprite, "board"),
      other = game.id("p2", unit, "board");
    game.playerOne.expectFailure({ type: "assignDamage", order: [other, token] });
    game.playerOne.assignDamage([token, other]);
  });
});
