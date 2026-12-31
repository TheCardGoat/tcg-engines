import { describe, expect, it } from "vitest";

import { suggestedActions, might } from "../../../../engine/src/index.ts";

import { rengar, unit, big, setup, settle, fund, start } from "../testing/location-restrictions.ts";

describe("Rengar, Pouncing", () => {
  it("joins an attack with Reaction timing, enters exhausted, and contributes Assault 2", () => {
    const game = setup(
      { hand: [rengar, "ogn-058-298"], board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const attacker = game.id("p1", unit);
    game.playerOne.move([attacker], "battlefield:0");
    start(game, "ogn-058-298", [[attacker]]);
    fund(game, rengar);
    const card = game.id("p1", rengar);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "play", card, location: "battlefield:0" }),
    );
    game.playerOne.play(card, { location: "battlefield:0" });
    expect(game.state.cards[card]).toMatchObject({ ready: false, location: "battlefield:0" });
    expect(might(game.state, game.state.cards[card])).toBe(5);
    settle(game);
  });
  it("does not treat a noncombat showdown as an attack", () => {
    const game = setup({ hand: [rengar], board: [{ cardId: unit }] });
    game.playerOne.move([game.id("p1", unit)], "battlefield:0");
    expect(game.state.showdown?.combat).toBe(false);
    fund(game, rengar);
    const card = game.id("p1", rengar);
    game.playerOne.expectFailure({ type: "play", card, location: "battlefield:0" });
    game.playerOne.play(card);
    expect(might(game.state, game.state.cards[card])).toBe(3);
  });
  it("can react as the defender to its controlled battlefield without gaining Assault", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { hand: [rengar], board: [{ cardId: big, location: "battlefield:0" }] },
    );
    game.playerOne.move([game.id("p1", unit)], "battlefield:0");
    game.pass();
    fund(game, rengar, "p2");
    const card = game.id("p2", rengar);
    game.playerTwo.play(card, { location: "battlefield:0" });
    expect(might(game.state, game.state.cards[card])).toBe(3);
  });
  it("cannot bypass Warden during an attack", () => {
    const game = setup(
      { hand: [rengar], board: [{ cardId: unit }] },
      {
        board: [
          { cardId: big, location: "battlefield:0" },
          { cardId: "ogn-070-298", location: "battlefield:1" },
        ],
      },
    );
    game.playerOne.move([game.id("p1", unit)], "battlefield:0");
    fund(game, rengar);
    const card = game.id("p1", rengar);
    game.playerOne.expectFailure({ type: "play", card, location: "battlefield:0" });
    game.playerOne.play(card);
  });
});
