import { describe, expect, it } from "vitest";

import {
  altar,
  unit,
  sprite,
  flash,
  setup,
  settle,
  end,
  cast,
  strength,
  shield,
} from "../testing/unleashed-battlefields.ts";

describe("Black Flame Altar", () => {
  it("grants Shield to both players' Temporary units here, adding Might only to defenders", () => {
    const game = setup(
      altar,
      { board: [{ cardId: sprite }] },
      { board: [{ cardId: sprite, location: "battlefield:0" }] },
    );
    const attacker = game.id("p1", sprite, "board"),
      defender = game.id("p2", sprite, "board");
    expect(shield(game, attacker)).toBe(0);
    expect(shield(game, defender)).toBe(1);
    expect(strength(game, defender)).toBe(3);
    game.playerOne.move([attacker], "battlefield:0");
    expect(shield(game, attacker)).toBe(1);
    expect(strength(game, attacker)).toBe(3);
    expect(strength(game, defender)).toBe(4);
  });
  it("does not grant Shield to ordinary units, or Temporary units elsewhere", () => {
    const game = setup(altar, {
      board: [
        { cardId: unit, location: "battlefield:0" },
        { cardId: sprite, location: "battlefield:1" },
      ],
    });
    expect(shield(game, game.id("p1", unit, "board"))).toBe(0);
    expect(shield(game, game.id("p1", sprite, "board"))).toBe(0);
  });
  it("grants Shield when Temporary is gained and removes it when the unit leaves", () => {
    const game = setup(altar, {
      hand: ["unl-165-219", flash],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const target = game.id("p1", unit, "board");
    game.energy("p1", 2);
    game.playerOne.play(game.id("p1", "unl-165-219", "hand"), { targets: [[target]] });
    settle(game);
    expect(shield(game, target)).toBe(1);
    cast(game, flash, [[target]]);
    expect(shield(game, target)).toBe(0);
  });
  it("stacks with existing Shield while Temporary's death trigger is suppressed", () => {
    const game = setup(altar, {
      hand: ["unl-165-219"],
      board: [
        { cardId: "unl-099-219", location: "battlefield:0" },
        { cardId: "unl-090-219", location: "battlefield:0" },
      ],
    });
    const target = game.id("p1", "unl-099-219", "board");
    game.energy("p1", 2);
    game.playerOne.play(game.id("p1", "unl-165-219", "hand"), { targets: [[target]] });
    settle(game);
    expect(shield(game, target)).toBe(3);
    end(game);
    end(game);
    expect(game.state.cards[target].zone).toBe("board");
    expect(shield(game, target)).toBe(3);
  });
});
