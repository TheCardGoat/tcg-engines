import { describe, expect, it } from "vitest";

import { applyAction, projectGame, hasSuggestedAction } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
import {
  vaults,
  unit,
  keeper,
  discipline,
  retreat,
  cub,
  runes,
  setup,
  settle,
  fund,
  play,
  cast,
  choose,
  end,
  hold,
} from "../testing/unleashed-battlefield-limits.ts";

describe("Vaults of Helia", () => {
  function prepared(hand: string[], extra: PlayerFixture["board"] = [], p2: PlayerFixture = {}) {
    const game = setup(
      vaults,
      { hand, board: [{ cardId: unit, location: "battlefield:0" }, ...extra] },
      p2,
    );
    hold(game);
    return game;
  }
  it("increases each non-token unit play by one Energy and exposes the active surcharge", () => {
    const game = prepared([keeper, keeper]);
    expect(projectGame(game.state, "p2").players.p1.nonTokenUnitCostIncrease).toBe(1);
    for (const card of game.ids("p1", keeper, "hand")) {
      fund(game, keeper);
      const action = { type: "play" as const, card };
      game.playerOne.expectFailure(action);
      expect(
        hasSuggestedAction(game.state, "p1", (a) => a.type === "play" && a.card === card),
      ).toBe(false);
      game.energy("p1", 1);
      expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
      game.act("p1", action);
      settle(game);
      expect(game.state.players.p1.energy).toBe(0);
    }
  });
  it("leaves spells, gear, and its controller's unit tokens at their ordinary costs", () => {
    const game = prepared([discipline, "ogn-032-298", "unl-069-219"]);
    cast(game, discipline, [[game.id("p1", unit, "board")]]);
    play(game, "ogn-032-298");
    cast(game, "unl-069-219");
    for (let i = 0; i < 2; i++) {
      game.playerOne.chooseLocation("p1:base");
      settle(game);
    }
    expect(game.ids("p1", "unl-t07", "board")).toHaveLength(2);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("applies the increase before Monch's discount", () => {
    const game = prepared(["unl-035-219", "ogn-050-298"], [], { board: [{ cardId: unit }] });
    cast(game, "ogn-050-298", [[game.id("p2", unit, "board")]]);
    game.energy("p1", 4);
    const action = { type: "play" as const, card: game.id("p1", "unl-035-219", "hand") };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.act("p1", action);
    expect(game.state.cards[action.card].ready).toBe(true);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("applies even when Hidden ignores the base cost", () => {
    const game = setup(vaults, {
      hand: [cub],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    game.power("p1", runes.body, 1);
    game.playerOne.hide(game.id("p1", cub, "hand"), "battlefield:0");
    hold(game);
    const action = { type: "play" as const, card: game.id("p1", cub, "hidden") };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.act("p1", action);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("applies to Ava's pending play that ignores the unit's base cost", () => {
    const game = prepared([cub], [{ cardId: "ogn-107-298" }], {
      board: [{ cardId: unit, location: "battlefield:1" }],
    });
    game.power("p1", runes.mind, 1);
    game.playerOne.move([game.id("p1", "ogn-107-298", "board")], "battlefield:1");
    choose(game);
    game.playerOne.chooseCards([game.id("p1", cub, "hand")]);
    settle(game);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    const action = { type: "play" as const, card: game.id("p1", cub, "chain") };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.act("p1", action);
    expect(game.state.cards[action.card].zone).toBe("board");
  });
  it("retains the surcharge after losing the battlefield and expires at turn end", () => {
    const game = prepared([keeper, retreat]);
    cast(game, retreat, [[game.id("p1", unit, "board")]]);
    expect(game.state.battlefields[0].controller).toBeUndefined();
    fund(game, keeper);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", keeper, "hand") });
    end(game);
    expect(game.state.players.p1.nonTokenUnitCostIncrease).toBe(0);
    end(game);
    play(game, keeper);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("adds a surcharge for every duplicated hold trigger", () => {
    const game = prepared([keeper], [{ cardId: "unl-087-219", location: "battlefield:0" }]);
    expect(game.state.players.p1.nonTokenUnitCostIncrease).toBe(2);
    fund(game, keeper, "p1", 1);
    const action = { type: "play" as const, card: game.id("p1", keeper, "hand") };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.act("p1", action);
    expect(game.state.players.p1.energy).toBe(0);
  });
});
