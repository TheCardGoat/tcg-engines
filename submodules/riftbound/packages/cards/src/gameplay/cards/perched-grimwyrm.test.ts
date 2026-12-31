import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions, projectGame } from "../../../../engine/src/index.ts";

import {
  grim,
  unit,
  small,
  help,
  setup,
  fund,
  cast,
  conquer,
  selected,
} from "../testing/location-restrictions.ts";

describe("Perched Grimwyrm", () => {
  it("cannot be played to base or to a battlefield merely controlled from an earlier turn", () => {
    const game = setup({ hand: [grim], board: [{ cardId: unit, location: "battlefield:0" }] });
    fund(game, grim);
    const card = game.id("p1", grim);
    for (const location of ["p1:base", "battlefield:0", "battlefield:1"] as const)
      game.playerOne.expectFailure({ type: "play", card, location });
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    expect(game.state.players.p1.scored).toContain("battlefield:0");
    expect(game.state.players.p1.conqueredThisTurn).toEqual([]);
    fund(game, grim);
    game.playerOne.expectFailure({ type: "play", card, location: "battlefield:0" });
  });
  it("plays only to the battlefield conquered this turn and serializes the public history", () => {
    const game = setup({
      hand: [grim],
      board: [{ cardId: unit }, { cardId: small, location: "battlefield:1" }],
    });
    conquer(game, game.id("p1", unit));
    fund(game, grim);
    const card = game.id("p1", grim);
    expect(projectGame(game.state, "p2").players.p1.conqueredThisTurn).toEqual(["battlefield:0"]);
    game.playerOne.expectFailure({ type: "play", card, location: "battlefield:1" });
    const action = { type: "play" as const, card, location: "battlefield:0" as const };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const replay = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    expect(replay.ok).toBe(true);
    game.act("p1", action);
    if (replay.ok)
      expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
  it("counts a conquest whose final point is replaced with a draw", () => {
    const game = setup({ points: 7, hand: [grim], board: [{ cardId: unit }] });
    conquer(game, game.id("p1", unit));
    expect(game.state.players.p1.points).toBe(7);
    expect(game.state.players.p1.hand).toHaveLength(2);
    fund(game, grim);
    game.playerOne.play(game.id("p1", grim), { location: "battlefield:0" });
    expect(game.state.winner).toBeUndefined();
  });
  it("expires conquest history at the next turn, independently of retained control", () => {
    const game = setup({ hand: [grim], board: [{ cardId: unit }] });
    conquer(game, game.id("p1", unit));
    game.playerOne.endTurn();
    expect(game.state.players.p1.conqueredThisTurn).toEqual([]);
    game.playerTwo.endTurn();
    fund(game, grim);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", grim),
      location: "battlefield:0",
    });
  });
  it.each([false, true])(
    "still enforces its restriction through Here to Help (conquered: %s)",
    (conquered) => {
      const game = setup({
        hand: [grim, help],
        board: [{ cardId: unit, location: conquered ? "p1:base" : "battlefield:0" }],
      });
      if (conquered) conquer(game, game.id("p1", unit));
      cast(game, help);
      const card = game.id("p1", grim);
      selected(game, card);
      fund(game, grim, "p1", 3);
      game.playerOne.expectFailure({ type: "play", card, location: "p1:base" });
      if (conquered) {
        game.playerOne.play(card, { location: "battlefield:0" });
        expect(game.state.cards[card].zone).toBe("board");
      } else {
        game.playerOne.expectFailure({ type: "play", card, location: "battlefield:0" });
        game.playerOne.cancelPlay();
        expect(game.state.cards[card].zone).toBe("hand");
      }
    },
  );
  it("cannot satisfy Warden and its own restriction, even through a pending play", () => {
    const game = setup(
      { hand: [grim, help], board: [{ cardId: unit }] },
      { board: [{ cardId: "ogn-070-298", location: "battlefield:1" }] },
    );
    conquer(game, game.id("p1", unit));
    cast(game, help);
    const card = game.id("p1", grim);
    selected(game, card);
    fund(game, grim, "p1", 3);
    for (const location of ["p1:base", "battlefield:0"] as const)
      game.playerOne.expectFailure({ type: "play", card, location });
    game.playerOne.cancelPlay();
  });
});
