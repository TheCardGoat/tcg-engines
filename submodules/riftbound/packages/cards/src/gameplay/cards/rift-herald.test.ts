import { describe, expect, it } from "vitest";

import { projectGame } from "../../../../engine/src/index.ts";

import {
  unit,
  retreat,
  runes,
  setup,
  settle,
  cast,
  hwei,
  herald,
  gear,
  pick,
  move,
} from "../testing/unleashed-private-choices.ts";

describe("Rift Herald's inspection and death play", () => {
  it("does nothing after death with no unit in hand", () => {
    const game = setup({ hand: ["ogn-229-298", gear], board: [{ cardId: herald }] });
    cast(game, "ogn-229-298", [[game.id("p1", herald, "board")]]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1.hand).toEqual([game.id("p1", gear, "hand")]);
  });
  it("permits declining the movement inspection's unit draw", () => {
    const game = setup({
      deck: [unit, gear, retreat],
      board: [{ cardId: herald }, { cardId: unit, location: "battlefield:0" }],
    });
    const original = game.state.players.p1.deck;
    move(game, game.id("p1", herald, "board"));
    pick(game, []);
    expect(new Set(game.state.players.p1.deck)).toEqual(new Set(original));
    expect(game.state.players.p1.cardsDrawnThisTurn ?? 0).toBe(0);
  });
  it("inspects on movement to a battlefield, but not on movement back to base", () => {
    const game = setup({
      deck: [unit, gear, retreat, unit],
      board: [{ cardId: herald }, { cardId: unit, location: "battlefield:0" }],
      hand: ["ogn-146-298"],
    });
    const card = game.id("p1", herald, "board"),
      top = game.state.players.p1.deck[0];
    move(game, card);
    pick(game, [top]);
    expect(game.state.cards[top].zone).toBe("hand");
    cast(game, "ogn-146-298", [[card]]);
    move(game, card, "p1:base");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1.cardsDrawnThisTurn).toBe(1);
  });
  for (const decline of [false, true])
    it(`${decline ? "may decline" : "plays"} a private unit after death`, () => {
      const game = setup({
        hand: ["ogn-229-298", unit],
        board: [{ cardId: herald }, { cardId: unit, location: "battlefield:0" }],
      });
      cast(game, "ogn-229-298", [[game.id("p1", herald, "board")]]);
      const card = game.id("p1", unit, "hand");
      expect(game.state.prompt?.type).toBe("selectCards");
      expect(projectGame(game.state, "p2").choiceCards).toBeUndefined();
      pick(game, decline ? [] : [card]);
      if (!decline) {
        expect(game.state.prompt?.type).toBe("finalizePlay");
        game.playerOne.expectFailure({ type: "play", card, location: "battlefield:0" });
        game.playerOne.play(card);
        settle(game);
      }
      expect(game.state.cards[card]).toMatchObject(
        decline ? { zone: "hand" } : { zone: "board", location: "p1:base", ready: false },
      );
    });
  it("requires printed Power even when Energy is ignored", () => {
    const game = setup({ hand: ["ogn-229-298", hwei], board: [{ cardId: herald }] });
    cast(game, "ogn-229-298", [[game.id("p1", herald, "board")]]);
    const card = game.id("p1", hwei, "hand");
    pick(game, [card]);
    game.playerOne.expectFailure({ type: "play", card });
    game.power("p1", runes.mind, 1);
    game.playerOne.play(card);
    settle(game);
    expect(game.state.cards[card]).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.state.players.p1.power.mind).toBe(0);
  });
});
