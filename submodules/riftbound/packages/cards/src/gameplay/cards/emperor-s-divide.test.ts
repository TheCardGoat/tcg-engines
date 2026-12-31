import { describe, expect, it } from "vitest";

import { divide, unit, big, runes, setup, settle, cast } from "../testing/turn-spells.ts";

describe("Emperor's Divide", () => {
  it("can move a unit from Hidden during the opponent's turn", () => {
    const game = setup(
      { hand: [divide], board: [{ cardId: unit, location: "battlefield:0" }] },
      { hand: ["ogn-058-298"] },
    );
    const card = game.id("p1", divide, "hand"),
      target = game.id("p1", unit, "board");
    game.power("p1", runes.order);
    game.playerOne.hide(card, "battlefield:0");
    game.playerOne.endTurn();
    game.energy("p2", 2);
    game.playerTwo.play(game.id("p2", "ogn-058-298", "hand"), { targets: [[target]] });
    if (game.state.priority !== "p1") game.pass();
    game.playerOne.play(card, { targets: [[target]] });
    settle(game);
    expect(game.state.cards[target].location).toBe("p1:base");
  });
  it("moves exhausted and ready units together while preserving readiness", () => {
    const game = setup({
      hand: [divide],
      board: [
        { cardId: big, location: "battlefield:0", ready: false },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    const a = game.id("p1", big),
      b = game.id("p1", unit);
    cast(game, divide, [[a, b]]);
    expect(game.state.cards[a]).toMatchObject({ location: "p1:base", ready: false });
    expect(game.state.cards[b]).toMatchObject({ location: "p1:base", ready: true });
  });
  it("allows zero targets but rejects targets at different battlefields", () => {
    const game = setup({
      hand: [divide],
      board: [
        { cardId: big, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:1" },
      ],
    });
    game.energy("p1", 2);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", divide),
      targets: [[game.id("p1", big), game.id("p1", unit)]],
    });
    cast(game, divide, [[]]);
    expect(game.state.cards[game.id("p1", big)].location).toBe("battlefield:0");
  });
});
