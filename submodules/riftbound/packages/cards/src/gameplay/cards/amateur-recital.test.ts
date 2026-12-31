import { describe, expect, it } from "vitest";
import { findSuggestedAction } from "../../../../engine/src/index.ts";

import {
  recital,
  unit,
  big,
  sentry,
  setup,
  end,
  choose,
} from "../testing/unleashed-battlefields.ts";

describe("Amateur Recital", () => {
  for (const targetPlayer of ["p1", "p2"] as const)
    it(`may move ${targetPlayer}'s unit from any battlefield to that unit's base`, () => {
      const game = setup(
        recital,
        { board: [{ cardId: unit, location: "battlefield:0", ready: false }] },
        { board: [{ cardId: big, location: "battlefield:1", ready: false }] },
      );
      end(game);
      end(game);
      expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
      const target = game.id(targetPlayer, targetPlayer === "p1" ? unit : big, "board"),
        ready = game.state.cards[target].ready;
      const action = findSuggestedAction(
        game.state,
        "p1",
        (a) => a.type === "chooseTargets" && a.targets?.[0]?.includes(target),
      );
      expect(action).toBeDefined();
      choose(game, [[target]]);
      expect(game.state.cards[target]).toMatchObject({ location: `${targetPlayer}:base`, ready });
      expect(game.state.players.p1.points).toBe(1);
    });
  it("can be declined and rejects a unit already in base", () => {
    const game = setup(recital, {
      board: [{ cardId: unit, location: "battlefield:0" }, { cardId: big }],
    });
    end(game);
    end(game);
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p1", big, "board")]],
    });
    choose(game, [], false);
    expect(game.state.cards[game.id("p1", unit, "board")].location).toBe("battlefield:0");
  });
  it("respects Determined Sentry's movement restriction without undoing the hold", () => {
    const game = setup(recital, { board: [{ cardId: sentry, location: "battlefield:0" }] });
    end(game);
    end(game);
    const target = game.id("p1", sentry, "board");
    choose(game, [[target]]);
    expect(game.state.cards[target].location).toBe("battlefield:0");
    expect(game.state.players.p1.points).toBe(1);
  });
  it("the player holding it controls the optional ability", () => {
    const game = setup(recital, {}, { board: [{ cardId: unit, location: "battlefield:0" }] });
    end(game);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    choose(game, [[game.id("p2", unit, "board")]]);
    expect(game.state.cards[game.id("p2", unit, "board")].location).toBe("p2:base");
  });
});
