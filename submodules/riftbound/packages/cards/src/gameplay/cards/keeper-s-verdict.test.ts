import { describe, expect, it } from "vitest";

import {
  applyAction,
  projectGame,
  suggestedActions,
  hasSuggestedAction,
} from "../../../../engine/src/index.ts";

import {
  verdict,
  unit,
  retreat,
  runes,
  setup,
  settle,
  fund,
  start,
  cast,
} from "../testing/unleashed-counter-deck.ts";

describe("Keeper's Verdict", () => {
  for (const option of [0, 1])
    it(`lets the owner place the unit on the ${option ? "bottom" : "top"}`, () => {
      const game = setup(
        { hand: [verdict] },
        { board: [{ cardId: unit, location: "battlefield:0", damage: 1, buff: 1 }] },
      );
      const target = game.id("p2", unit, "board"),
        deck = game.state.players.p2.deck;
      cast(game, verdict, [[target]]);
      expect(game.state.prompt).toMatchObject({ type: "choice", player: "p2" });
      game.playerOne.expectFailure({ type: "chooseOption", option });
      game.playerTwo.expectFailure({ type: "chooseOption", option: 2 });
      expect([...suggestedActions(game.state, "p2")]).toEqual([
        { type: "chooseOption", option: 0 },
        { type: "chooseOption", option: 1 },
      ]);
      const action = { type: "chooseOption" as const, option };
      const continued = applyAction(JSON.parse(JSON.stringify(game.state)), "p2", action);
      expect(continued.ok).toBe(true);
      game.act("p2", action);
      settle(game);
      expect(game.state.players.p2.deck).toEqual(option ? [...deck, target] : [target, ...deck]);
      expect(game.state.cards[target]).toMatchObject({ zone: "deck", damage: 0, buff: 0 });
      expect(
        game.state.events.filter(
          (e) => e.card === target && ["killed", "recycled", "discarded"].includes(e.type),
        ),
      ).toEqual([]);
      expect(projectGame(game.state, "p1").cards.some((c) => c.id === target)).toBe(false);
    });
  it("the owner chooses even when the spell's controller owns the enemy unit", () => {
    const game = setup(
      { hand: [verdict] },
      { board: [{ cardId: unit, owner: "p1", location: "battlefield:0" }] },
    );
    const target = game.id("p2", unit, "board"),
      deck = game.state.players.p1.deck;
    cast(game, verdict, [[target]]);
    expect(game.state.prompt).toMatchObject({ type: "choice", player: "p1" });
    game.playerOne.chooseOption(0);
    settle(game);
    expect(game.state.players.p1.deck).toEqual([target, ...deck]);
    expect(game.state.cards[target].controller).toBe("p1");
  });
  it("rejects friendly units and enemy units in base", () => {
    const game = setup(
      { hand: [verdict], board: [{ cardId: unit, location: "battlefield:1" }] },
      { board: [{ cardId: unit }] },
    );
    fund(game, verdict);
    const card = game.id("p1", verdict, "hand");
    for (const player of ["p1", "p2"] as const)
      game.playerOne.expectFailure({
        type: "play",
        card,
        targets: [[game.id(player, unit, "board")]],
      });
    expect(hasSuggestedAction(game.state, "p1", (a) => a.type === "play" && a.card === card)).toBe(
      false,
    );
  });
  for (const response of [retreat, "ogs-011-024"])
    it(`does not ask for a choice when ${response} invalidates the target`, () => {
      const game = setup(
        { hand: [verdict] },
        { hand: [response], board: [{ cardId: unit, location: "battlefield:0" }] },
      );
      const target = game.id("p2", unit, "board"),
        deck = game.state.players.p2.deck;
      start(game, verdict, [[target]]);
      cast(game, response, [[target]], "p2");
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.players.p2.deck).toEqual(deck);
      expect(game.state.cards[target].zone).toBe(response === retreat ? "hand" : "board");
    });
  it("can still place a target that moved to a different battlefield", () => {
    const tideturner = "ogn-199-298";
    const game = setup(
      { hand: [verdict] },
      {
        hand: [tideturner],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: "ogn-044-298", location: "battlefield:1" },
        ],
      },
    );
    game.playerOne.endTurn();
    settle(game);
    game.power("p2", runes.chaos, 1);
    game.playerTwo.hide(game.id("p2", tideturner, "hand"), "battlefield:1");
    game.playerTwo.endTurn();
    settle(game);
    const target = game.id("p2", unit, "board");
    start(game, verdict, [[target]]);
    game.pass();
    game.playerTwo.play(game.id("p2", tideturner, "hidden"));
    game.playerTwo.chooseTargets([[target]]);
    settle(game);
    expect(game.state.cards[target].location).toBe("battlefield:1");
    expect(game.state.prompt).toMatchObject({ type: "choice", player: "p2" });
    game.playerTwo.chooseOption(1);
    settle(game);
    expect(game.state.players.p2.deck.at(-1)).toBe(target);
  });
  it("removes a token instead of leaving it in the owner's deck", () => {
    const game = setup(
      { hand: [verdict] },
      { board: [{ cardId: "ogn-271-298", location: "battlefield:0" }] },
    );
    const target = game.id("p2", "ogn-271-298", "board"),
      deck = game.state.players.p2.deck;
    cast(game, verdict, [[target]]);
    game.playerTwo.chooseOption(0);
    settle(game);
    expect(game.state.cards[target].zone).toBe("removed");
    expect(game.state.players.p2.deck).toEqual(deck);
  });
  it("Repeat gives each target's owner a separate choice with remapped targets", () => {
    const game = setup(
      { hand: [verdict], board: [{ cardId: "sfd-078-221" }] },
      {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: "ogn-044-298", owner: "p1", location: "battlefield:0" },
        ],
      },
    );
    const first = game.id("p2", unit, "board"),
      second = game.id("p2", "ogn-044-298", "board");
    game.power("p1", runes.body, 1);
    game.playerOne.activate(game.id("p1", "sfd-078-221", "board"), 0);
    settle(game);
    fund(game, verdict);
    fund(game, verdict);
    game.playerOne.play(game.id("p1", verdict, "hand"), {
      targets: [[first], [second]],
      repeat: [0],
    });
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "choice", player: "p2" });
    game.playerTwo.chooseOption(0);
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "choice", player: "p1" });
    game.playerOne.chooseOption(1);
    settle(game);
    expect(game.state.players.p2.deck[0]).toBe(first);
    expect(game.state.players.p1.deck.at(-1)).toBe(second);
  });
});
