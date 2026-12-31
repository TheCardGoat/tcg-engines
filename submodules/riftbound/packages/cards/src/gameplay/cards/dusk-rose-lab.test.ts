import { describe, expect, it } from "vitest";

import { hasSuggestedAction } from "../../../../engine/src/index.ts";

import {
  lab,
  unit,
  recruit,
  setup,
  settle,
  choose,
  end,
} from "../testing/unleashed-battlefield-choices.ts";

describe("Dusk Rose Lab", () => {
  it("kills its controller's unit before holding and draws one in addition to the normal draw", () => {
    const game = setup(lab, {}, { board: [{ cardId: unit, location: "battlefield:0" }] });
    const target = game.id("p2", unit, "board");
    end(game);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    game.playerTwo.chooseTargets([], { costs: [[target]], payCost: true });
    expect(game.state.cards[target].zone).toBe("trash");
    expect(game.state.players.p2.cardsDrawnThisTurn ?? 0).toBe(0);
    settle(game);
    expect(game.state.players.p2.cardsDrawnThisTurn).toBe(2);
    expect(game.state.players.p2.points).toBe(0);
    expect(game.state.phase).toBe("main");
  });
  it("restricts the kill cost to friendly units at this battlefield", () => {
    const game = setup(
      lab,
      { board: [{ cardId: unit }] },
      {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: "ogn-044-298" },
          { cardId: "ogn-032-298" },
        ],
      },
    );
    const target = game.id("p2", unit, "board");
    end(game);
    for (const id of [
      game.id("p1", unit, "board"),
      game.id("p2", "ogn-044-298", "board"),
      game.id("p2", "ogn-032-298", "board"),
    ])
      game.playerTwo.expectFailure({
        type: "chooseTargets",
        targets: [],
        costs: [[id]],
        payCost: true,
      });
    expect(
      hasSuggestedAction(
        game.state,
        "p2",
        (a) => a.type === "chooseTargets" && a.costs?.[0]?.includes(target),
      ),
    ).toBe(true);
    choose(game, [], true, [[target]]);
    expect(game.state.players.p2.cardsDrawnThisTurn).toBe(2);
  });
  it("can decline without killing a unit and then score normally", () => {
    const game = setup(lab, {}, { board: [{ cardId: unit, location: "battlefield:0" }] });
    end(game);
    choose(game, [], false);
    expect(game.state.players.p2.points).toBe(1);
    expect(game.state.players.p2.cardsDrawnThisTurn).toBe(1);
  });
  it("does not trigger during the opposing turn or while uncontrolled", () => {
    for (const occupied of [false, true]) {
      const game = setup(lab, {
        board: occupied ? [{ cardId: unit, location: "battlefield:0" }] : [],
      });
      end(game);
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.phase).toBe("main");
      expect(game.state.players.p1.cardsDrawnThisTurn ?? 0).toBe(0);
    }
  });
  it("a replacement of its kill still pays the cost, recalls the unit, and permits the draw", () => {
    const game = setup(
      lab,
      {},
      { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: "ogn-077-298" }] },
    );
    const target = game.id("p2", unit, "board"),
      hourglass = game.id("p2", "ogn-077-298", "board");
    end(game);
    choose(game, [], true, [[target]]);
    expect(game.state.cards[target]).toMatchObject({ zone: "board", location: "p2:base" });
    expect(game.state.cards[hourglass].zone).toBe("trash");
    expect(game.state.players.p2.cardsDrawnThisTurn).toBe(2);
    expect(game.state.players.p2.points).toBe(0);
  });
  it("can sacrifice a token and still hold if another friendly unit remains", () => {
    const game = setup(
      lab,
      {},
      {
        board: [
          { cardId: recruit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    const target = game.id("p2", recruit, "board");
    end(game);
    choose(game, [], true, [[target]]);
    expect(game.state.cards[target].zone).toBe("removed");
    expect(game.state.players.p2.points).toBe(1);
    expect(game.state.players.p2.cardsDrawnThisTurn).toBe(2);
  });
});
