import { describe, expect, it } from "vitest";

import { findSuggestedAction } from "../../../../engine/src/index.ts";

import {
  crab,
  stare,
  small,
  unit,
  big,
  retreat,
  discipline,
  portal,
  runes,
  setup,
  settle,
  fund,
  cast,
} from "../testing/scuttle-stare.ts";

describe("Stare Down", () => {
  it("moves only strictly smaller enemies at the chosen battlefield and gains XP", () => {
    const game = setup(
      { hand: [stare], board: [{ cardId: unit }] },
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: big, location: "battlefield:0" },
          { cardId: small, location: "battlefield:1" },
        ],
      },
    );
    const enemies = game.ids("p2", small, "board");
    cast(game, stare, [[game.id("p1", unit, "board")], ["battlefield:0"]]);
    expect(game.state.cards[enemies[0]].location).toBe("p2:base");
    expect(game.state.cards[enemies[1]].location).toBe("battlefield:1");
    expect(game.state.cards[game.id("p2", unit, "board")].location).toBe("battlefield:0");
    expect(game.state.cards[game.id("p2", big, "board")].location).toBe("battlefield:0");
    expect(game.state.players.p1.xp).toBe(1);
  });
  it("compares the chosen unit's live Might after a response", () => {
    const game = setup(
      { hand: [stare, discipline], board: [{ cardId: small }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const chosen = game.id("p1", small, "board"),
      enemy = game.id("p2", small, "board");
    fund(game, stare);
    game.playerOne.play(game.id("p1", stare), { targets: [[chosen], ["battlefield:0"]] });
    cast(game, discipline, [[chosen]]);
    expect(game.state.cards[enemy].location).toBe("p2:base");
  });
  it("also compares enemy Might at resolution", () => {
    const game = setup(
      { hand: [stare], board: [{ cardId: unit }] },
      { hand: [discipline], board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const enemy = game.id("p2", small, "board");
    fund(game, stare);
    game.playerOne.play(game.id("p1", stare), {
      targets: [[game.id("p1", unit, "board")], ["battlefield:0"]],
    });
    cast(game, discipline, [[enemy]], "p2");
    expect(game.state.cards[enemy].location).toBe("battlefield:0");
    expect(game.state.players.p1.xp).toBe(1);
  });
  it("still gains XP if its chosen unit becomes a mistarget", () => {
    const game = setup(
      { hand: [stare, retreat], board: [{ cardId: unit }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const chosen = game.id("p1", unit, "board"),
      enemy = game.id("p2", small, "board");
    fund(game, stare);
    game.playerOne.play(game.id("p1", stare), { targets: [[chosen], ["battlefield:0"]] });
    cast(game, retreat, [[chosen]]);
    expect(game.state.cards[chosen].zone).toBe("hand");
    expect(game.state.cards[enemy].location).toBe("battlefield:0");
    expect(game.state.players.p1.xp).toBe(1);
  });
  it("does not move friendly units at the chosen battlefield", () => {
    const game = setup({
      hand: [stare],
      board: [{ cardId: unit }, { cardId: small, location: "battlefield:0" }],
    });
    cast(game, stare, [[game.id("p1", unit, "board")], ["battlefield:0"]]);
    expect(game.state.cards[game.id("p1", small, "board")].location).toBe("battlefield:0");
    expect(game.state.players.p1.xp).toBe(1);
  });
  it("gains XP with an empty battlefield or a zero Might chosen unit", () => {
    const game = setup({ hand: [stare], board: [{ cardId: crab }] });
    cast(game, stare, [[game.id("p1", crab)], ["battlefield:0"]]);
    expect(game.state.players.p1.xp).toBe(1);
  });
  it("does not charge Deflect for enemy units affected without being chosen", () => {
    const game = setup(
      { hand: [stare], board: [{ cardId: unit }] },
      { board: [{ cardId: "unl-t02", location: "battlefield:0" }] },
    );
    cast(game, stare, [[game.id("p1", unit, "board")], ["battlefield:0"]]);
    expect(game.state.cards[game.id("p2", "unl-t02")].location).toBe("p2:base");
  });
  it("obeys Vilemaw's Lair's movement restriction and still grants XP", () => {
    const game = setup(
      { hand: [stare], board: [{ cardId: unit }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
      "ogn-295-298",
    );
    cast(game, stare, [[game.id("p1", unit, "board")], ["battlefield:0"]]);
    expect(game.state.cards[game.id("p2", small, "board")].location).toBe("battlefield:0");
    expect(game.state.players.p1.xp).toBe(1);
  });
  it("emits a move and triggers Nilah's XP, preserving exhaustion", () => {
    const nilah = "unl-115-219";
    const game = setup(
      { hand: [stare], board: [{ cardId: big }] },
      { board: [{ cardId: nilah, location: "battlefield:0", ready: false }] },
    );
    cast(game, stare, [[game.id("p1", big)], ["battlefield:0"]]);
    expect(game.state.cards[game.id("p2", nilah)]).toMatchObject({
      location: "p2:base",
      ready: false,
    });
    expect(game.state.players.p2.xp).toBe(1);
    expect(game.state.players.p1.xp).toBe(1);
  });
  it("remaps both the battlefield and comparison unit for each Repeat execution", () => {
    const game = setup(
      { hand: [stare], board: [{ cardId: unit }, { cardId: big }, { cardId: portal }] },
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    );
    game.power("p1", runes.calm);
    game.playerOne.activate(game.id("p1", portal), 0);
    settle(game);
    game.energy("p1", 4);
    game.playerOne.play(game.id("p1", stare), {
      repeat: [0],
      targets: [
        [game.id("p1", unit, "board")],
        ["battlefield:0"],
        [game.id("p1", big)],
        ["battlefield:1"],
      ],
    });
    settle(game);
    expect(game.state.cards[game.id("p2", small, "board")].location).toBe("p2:base");
    expect(game.state.cards[game.id("p2", unit, "board")].location).toBe("p2:base");
    expect(game.state.players.p1.xp).toBe(2);
  });
  it("offers executable choices and rejects choosing an enemy as the comparison unit", () => {
    const game = setup(
      { hand: [stare], board: [{ cardId: unit }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    fund(game, stare);
    const before = game.state,
      card = game.id("p1", stare);
    game.playerOne.expectFailure({
      type: "play",
      card,
      targets: [[game.id("p2", small, "board")], ["battlefield:0"]],
    });
    expect(game.state).toEqual(before);
    const action = findSuggestedAction(
      game.state,
      "p1",
      (a) => a.type === "play" && a.card === card,
    );
    expect(action).toBeDefined();
    if (!action) throw new Error("Missing Stare Down play");
    game.act("p1", action);
    settle(game);
    expect(game.state.players.p1.xp).toBe(1);
  });
});
