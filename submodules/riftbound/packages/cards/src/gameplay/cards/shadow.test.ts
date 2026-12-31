import { describe, expect, it } from "vitest";

import { shadow, unit, big, runes, setup, settle, end } from "../testing/unleashed-stun-return.ts";

describe("Shadow", () => {
  for (const field of [false, true])
    it(`enters ${field ? "ready at a controlled battlefield" : "exhausted in base"}`, () => {
      const game = setup({ hand: [shadow], board: [{ cardId: unit, location: "battlefield:0" }] });
      game.energy("p1", 3);
      const card = game.id("p1", shadow, "hand");
      game.playerOne.play(card, { location: field ? "battlefield:0" : "p1:base" });
      expect(game.state.cards[card].ready).toBe(field);
    });
  it("exhausts and pays any-domain Power to stun an enemy attacking here", () => {
    const game = setup(
      { board: [{ cardId: shadow, location: "battlefield:0" }] },
      { board: [{ cardId: unit }] },
    );
    end(game);
    game.playerTwo.move([game.id("p2", unit, "board")], "battlefield:0");
    game.pass();
    game.energy("p1", 1);
    game.power("p1", runes.fury, 1);
    const source = game.id("p1", shadow, "board"),
      target = game.id("p2", unit, "board");
    game.playerOne.activate(source, 0, { targets: [[target]] });
    settle(game);
    expect(game.state.cards[source].ready).toBe(false);
    expect(game.state.cards[target].stunned).toBe(true);
    game.playerOne.expectFailure({
      type: "activate",
      card: source,
      ability: 0,
      targets: [[target]],
    });
    game.pass();
    game.pass();
    expect(game.state.prompt).toMatchObject({ type: "damage", player: "p2", amount: 0 });
  });
  it("cannot choose an attacker at another battlefield", () => {
    const game = setup(
      {
        board: [
          { cardId: shadow, location: "battlefield:1" },
          { cardId: big, location: "battlefield:0" },
        ],
      },
      { board: [{ cardId: unit }] },
    );
    end(game);
    game.playerTwo.move([game.id("p2", unit, "board")], "battlefield:0");
    game.pass();
    game.energy("p1", 1);
    game.power("p1", runes.fury, 1);
    game.playerOne.expectFailure({
      type: "activate",
      card: game.id("p1", shadow, "board"),
      ability: 0,
      targets: [[game.id("p2", unit, "board")]],
    });
  });
});
