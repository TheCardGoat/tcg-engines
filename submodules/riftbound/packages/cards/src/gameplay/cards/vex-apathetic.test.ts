import { describe, expect, it } from "vitest";
import { expectDeflectPayment } from "../testing/keywords.ts";

import { applyAction, hasSuggestedAction } from "../../../../engine/src/index.ts";

import {
  vex,
  unit,
  rearguard,
  retreat,
  flash,
  runes,
  setup,
  settle,
  fund,
  cast,
  end,
  readyUnit,
} from "../testing/unleashed-prohibitions.ts";

describe("Vex, Apathetic", () => {
  it("requires extra Power when an opponent targets it", () => {
    expectDeflectPayment("unl-150-219");
  });
  it("stuns an accelerated enemy play and forbids its controller's standard movement until end of turn", () => {
    const game = setup(
      { board: [{ cardId: vex, location: "battlefield:0" }] },
      { hand: [rearguard] },
    );
    end(game);
    const target = readyUnit(game);
    settle(game);
    expect(game.state.cards[target]).toMatchObject({
      ready: true,
      stunned: true,
      cannotMoveBy: ["p2"],
    });
    const action = {
      type: "move" as const,
      cards: [target],
      destination: "battlefield:1" as const,
    };
    game.playerTwo.expectFailure(action);
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p2", action).ok).toBe(false);
    expect(
      hasSuggestedAction(game.state, "p2", (a) => a.type === "move" && a.cards.includes(target)),
    ).toBe(false);
    end(game);
    end(game);
    game.act("p2", action);
    expect(game.state.cards[target].location).toBe("battlefield:1");
  });
  it("negates its opponent's Flash only for the restricted unit", () => {
    const game = setup(
      { board: [{ cardId: vex, location: "battlefield:0" }] },
      { hand: [rearguard, flash], board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    end(game);
    const target = readyUnit(game, "battlefield:1");
    settle(game);
    const other = game.id("p2", unit, "board");
    cast(game, flash, [[target, other]], "p2");
    expect(game.state.cards[target].location).toBe("battlefield:1");
    expect(game.state.cards[other].location).toBe("p2:base");
  });
  it("also observes opponent token plays, but allows another player to move that unit", () => {
    const game = setup({
      hand: ["unl-130-219", "ogn-043-298"],
      board: [{ cardId: vex, location: "battlefield:0" }],
    });
    cast(game, "unl-130-219");
    expect(game.state.prompt).toMatchObject({ type: "token", player: "p2" });
    game.playerTwo.chooseLocation("p2:base");
    settle(game);
    const target = game.id("p2", "unl-t02", "board");
    expect(game.state.cards[target]).toMatchObject({ stunned: true, cannotMoveBy: ["p2"] });
    fund(game, "ogn-043-298");
    game.power("p1", runes.body, 1);
    game.playerOne.play(game.id("p1", "ogn-043-298", "hand"), {
      targets: [[target]],
      destinations: ["battlefield:1"],
    });
    settle(game);
    expect(game.state.cards[target].location).toBe("battlefield:1");
  });
  it("does not trigger from base or for its controller's own unit play", () => {
    const game = setup({ board: [{ cardId: vex }] }, { hand: [rearguard] });
    end(game);
    const target = readyUnit(game);
    settle(game);
    expect(game.state.cards[target].stunned).toBe(false);
    expect(game.state.cards[target].cannotMoveBy ?? []).toEqual([]);
    const own = setup({ hand: [rearguard], board: [{ cardId: vex, location: "battlefield:0" }] });
    cast(own, rearguard);
    expect(own.state.cards[own.id("p1", rearguard, "board")].stunned).toBe(false);
  });
  it("a queued restriction still resolves after Vex leaves", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: vex, location: "battlefield:0" }] },
      { hand: [rearguard] },
    );
    end(game);
    const target = readyUnit(game);
    cast(game, retreat, [[game.id("p1", vex, "board")]]);
    expect(game.state.cards[target]).toMatchObject({ stunned: true, cannotMoveBy: ["p2"] });
  });
  it("does not follow a unit that returns to hand before the trigger resolves", () => {
    const game = setup(
      { board: [{ cardId: vex, location: "battlefield:0" }] },
      { hand: [rearguard, retreat] },
    );
    end(game);
    const target = readyUnit(game);
    cast(game, retreat, [[target]], "p2");
    expect(game.state.cards[target]).toMatchObject({
      zone: "hand",
      stunned: false,
      cannotMoveBy: [],
    });
  });
  it("does not prevent a death replacement from recalling the restricted unit", () => {
    const game = setup(
      { board: [{ cardId: vex, location: "battlefield:0" }] },
      {
        hand: [rearguard, "ogn-229-298"],
        board: [{ cardId: unit, location: "battlefield:1" }, { cardId: "ogn-077-298" }],
      },
    );
    end(game);
    const target = readyUnit(game, "battlefield:1");
    settle(game);
    cast(game, "ogn-229-298", [[target]], "p2");
    expect(game.state.cards[target]).toMatchObject({
      zone: "board",
      location: "p2:base",
      cannotMoveBy: ["p2"],
    });
  });
  it("multiple copies do not create duplicate player prohibitions", () => {
    const game = setup(
      {
        board: [
          { cardId: vex, location: "battlefield:0" },
          { cardId: vex, location: "battlefield:0" },
        ],
      },
      { hand: [rearguard] },
    );
    end(game);
    const target = readyUnit(game);
    settle(game);
    expect(game.state.cards[target].cannotMoveBy).toEqual(["p2"]);
  });
});
