import { describe, expect, it } from "vitest";

import {
  waste,
  unit,
  big,
  recruit,
  retreat,
  flash,
  setup,
  cast,
  strength,
} from "../testing/unleashed-battlefields.ts";

describe("Forbidding Waste", () => {
  it("reduces only a lone defender, only during combat", () => {
    const game = setup(
      waste,
      { hand: [flash], board: [{ cardId: unit }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const attacker = game.id("p1", unit, "board"),
      defender = game.id("p2", unit, "board");
    expect(strength(game, defender)).toBe(4);
    game.playerOne.move([attacker], "battlefield:0");
    expect(strength(game, attacker)).toBe(4);
    expect(strength(game, defender)).toBe(2);
    cast(game, flash, [[attacker]]);
    game.pass();
    game.pass();
    expect(strength(game, defender)).toBe(4);
  });
  it("counts other friendly units here, and updates when that companion leaves", () => {
    const game = setup(
      waste,
      { board: [{ cardId: big }] },
      {
        hand: [retreat],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    const [defender, companion] = game.ids("p2", unit, "board");
    game.playerOne.move([game.id("p1", big, "board")], "battlefield:0");
    expect(strength(game, defender)).toBe(4);
    cast(game, retreat, [[companion]], "p2");
    expect(strength(game, defender)).toBe(2);
  });
  it("combines with printed Shield and ignores units at another location", () => {
    const game = setup(
      waste,
      { board: [{ cardId: big }] },
      {
        board: [
          { cardId: "unl-099-219", location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    );
    game.playerOne.move([game.id("p1", big, "board")], "battlefield:0");
    expect(strength(game, game.id("p2", "unl-099-219", "board"))).toBe(3);
  });
  it("zero Might does not kill an undamaged defender", () => {
    const game = setup(
      waste,
      { board: [{ cardId: unit }] },
      { board: [{ cardId: recruit, location: "battlefield:0" }] },
    );
    const defender = game.id("p2", recruit, "board");
    game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
    expect(strength(game, defender)).toBe(0);
    expect(game.state.cards[defender].zone).toBe("board");
  });
});
