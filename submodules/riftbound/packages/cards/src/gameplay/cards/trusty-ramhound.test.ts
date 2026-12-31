import { describe, expect, it } from "vitest";

import { might } from "../../../../engine/src/index.ts";

import { card, unit, small, gold, setup, play } from "../testing/spiritforged-conditional-units.ts";

describe("Trusty Ramhound", () => {
  it("Trusty Ramhound continuously gains only one Might from any number of nearby allies", () => {
    const game = setup({
      hand: ["ogn-104-298"],
      board: [{ cardId: card(159) }, { cardId: unit }, { cardId: small }],
    });
    const id = game.id("p1", card(159));
    expect(might(game.state, game.state.cards[id])).toBe(3);
    game.playerOne.move([id], "battlefield:0");
    expect(might(game.state, game.state.cards[id])).toBe(2);
    game.pass();
    game.pass();
    game.playerOne.move([game.id("p1", unit)], "battlefield:0");
    expect(might(game.state, game.state.cards[id])).toBe(3);
    play(game, "ogn-104-298", [[game.id("p1", unit)]]);
    expect(might(game.state, game.state.cards[id])).toBe(2);
  });
  it("Trusty Ramhound counts friendly tokens but not gear or enemy units", () => {
    const game = setup(
      { board: [{ cardId: card(159) }, { cardId: gold }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", card(159));
    expect(might(game.state, game.state.cards[id])).toBe(2);
    game.playerOne.move([id], "battlefield:0");
    expect(might(game.state, game.state.cards[id])).toBe(2);
    const tokens = setup({ board: [{ cardId: card(159) }, { cardId: "ogn-271-298" }] });
    expect(might(tokens.state, tokens.state.cards[tokens.id("p1", card(159))])).toBe(3);
  });
});
