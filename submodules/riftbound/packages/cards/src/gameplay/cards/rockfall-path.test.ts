import { describe, expect, it } from "vitest";

import { suggestedActions } from "../../../../engine/src/index.ts";

import {
  rockfall,
  rengar,
  unit,
  small,
  big,
  help,
  runes,
  setup,
  settle,
  fund,
  cast,
  conquer,
  selected,
} from "../testing/location-restrictions.ts";

describe("Rockfall Path", () => {
  it("forbids units even at a controlled battlefield, without spending resources on rejected plays", () => {
    const game = setup(
      { hand: [unit], board: [{ cardId: small, location: "battlefield:0" }] },
      {},
      [rockfall, "ogn-280-298"],
    );
    const card = game.id("p1", unit, "hand");
    fund(game, unit);
    const before = game.state;
    game.playerOne.expectFailure({ type: "play", card, location: "battlefield:0" });
    expect(game.state).toEqual(before);
    expect(
      [...suggestedActions(game.state, "p1")].filter(
        (action) => action.type === "play" && action.card === card,
      ),
    ).not.toContainEqual(expect.objectContaining({ location: "battlefield:0" }));
    game.playerOne.play(card);
    expect(game.state.cards[card].location).toBe("p1:base");
  });
  it("allows moving units there and conquering it", () => {
    const game = setup({ board: [{ cardId: unit }] }, {}, [rockfall, "ogn-280-298"]);
    const card = game.id("p1", unit);
    conquer(game, card);
    expect(game.state.cards[card].location).toBe("battlefield:0");
    expect(game.state.players.p1.points).toBe(1);
  });
  it("allows hiding a unit but prevents its later play", () => {
    const game = setup(
      { hand: ["ogn-135-298"], board: [{ cardId: unit, location: "battlefield:0" }] },
      {},
      [rockfall, "ogn-280-298"],
    );
    const card = game.id("p1", "ogn-135-298");
    game.power("p1", runes.body);
    game.playerOne.hide(card, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.playerOne.expectFailure({ type: "play", card });
    expect(game.state.cards[card].zone).toBe("hidden");
  });
  it("applies to Here to Help's mandatory location without a base fallback", () => {
    const game = setup(
      { hand: [help, unit], board: [{ cardId: small, location: "battlefield:0" }] },
      {},
      [rockfall, "ogn-280-298"],
    );
    cast(game, help);
    const card = game.id("p1", unit, "hand");
    selected(game, card);
    fund(game, unit, "p1", 3);
    for (const location of ["p1:base", "battlefield:0"] as const)
      game.playerOne.expectFailure({ type: "play", card, location });
    game.playerOne.cancelPlay();
    expect(game.state.cards[card].zone).toBe("hand");
  });
  it("omits the battlefield from token placement choices", () => {
    const game = setup(
      { hand: ["ogn-094-298"], board: [{ cardId: unit, location: "battlefield:0" }] },
      {},
      [rockfall, "ogn-280-298"],
    );
    cast(game, "ogn-094-298");
    expect(game.state.prompt).toMatchObject({ type: "token", locations: ["p1:base"] });
    game.playerOne.expectFailure({ type: "chooseLocation", location: "battlefield:0" });
    game.playerOne.chooseLocation("p1:base");
    expect(game.state.cards[game.id("p1", "ogn-274-298")].location).toBe("p1:base");
  });
  it("negates a hidden spell's required token play instead of moving it to base", () => {
    const game = setup(
      { hand: ["ogn-094-298"], board: [{ cardId: unit, location: "battlefield:0" }] },
      {},
      [rockfall, "ogn-280-298"],
    );
    const spell = game.id("p1", "ogn-094-298");
    game.power("p1", runes.body);
    game.playerOne.hide(spell, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.playerOne.play(spell);
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.ids("p1", "ogn-274-298")).toEqual([]);
    expect(game.state.cards[spell].zone).toBe("trash");
  });
  it("negates a move trigger's token play while preserving the completed move", () => {
    const game = setup({ board: [{ cardId: "ogn-222-298" }] }, {}, [rockfall, "ogn-280-298"]);
    const card = game.id("p1", "ogn-222-298");
    conquer(game, card);
    expect(game.state.cards[card].location).toBe("battlefield:0");
    expect(game.ids("p1", "ogn-271-298")).toEqual([]);
    expect(game.state.players.p1.points).toBe(1);
  });
  it("overrides Rengar's permission to enter the battlefield being attacked", () => {
    const game = setup(
      { hand: [rengar], board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
      [rockfall, "ogn-280-298"],
    );
    game.playerOne.move([game.id("p1", unit)], "battlefield:0");
    fund(game, rengar);
    const card = game.id("p1", rengar);
    game.playerOne.expectFailure({ type: "play", card, location: "battlefield:0" });
    game.playerOne.play(card);
    expect(game.state.cards[card].location).toBe("p1:base");
  });
});
