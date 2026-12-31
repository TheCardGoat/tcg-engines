import { expectAccelerate } from "../testing/keywords.ts";
import { expectGankingMovement } from "../testing/ganking.ts";
import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, settle } from "../testing/turn-history.ts";

describe("Miss Fortune", () => {
  it("may pay Accelerate to enter ready", () =>
    expectAccelerate("ogn-162-298", 5, "ogn-126-298", 1));
  it("moves between battlefields with Ganking", () => expectGankingMovement("ogn-162-298"));
  it("Miss Fortune's first move can ready an exhausted rune, but cannot target herself or a ready card", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: "ogn-162-298" },
            { cardId: runeIds.body, ready: false },
            { cardId: "ogn-219-298" },
          ],
        },
      },
      fields,
    );
    const captain = game.id("p1", "ogn-162-298"),
      rune = game.id("p1", runeIds.body);
    game.playerOne.move([captain], "battlefield:0");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[captain]] });
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p1", "ogn-219-298", "board")]],
    });
    game.playerOne.chooseTargets([[rune]]);
    settle(game);
    expect(game.state.cards[rune].ready).toBe(true);
  });
  it("Miss Fortune can ready a legend and triggers again on her first move of a new turn", () => {
    const game = new RiftboundTestEngine(
      { p1: { legend: "ogn-257-298", board: [...resources(), { cardId: "ogn-162-298" }] } },
      fields,
    );
    const captain = game.id("p1", "ogn-162-298"),
      legend = game.id("p1", "ogn-257-298");
    for (const destination of ["battlefield:0", "p1:base"] as const) {
      game.energy("p1", 1);
      game.playerOne.activate(legend, 0, { targets: [[captain]] });
      settle(game);
      expect(game.state.cards[legend].ready).toBe(false);
      game.playerOne.move([captain], destination);
      game.playerOne.chooseTargets([[legend]]);
      settle(game);
      expect(game.state.cards[legend].ready).toBe(true);
      expect(game.state.cards[captain].movesThisTurn).toBe(1);
      if (destination === "battlefield:0") {
        game.playerOne.endTurn();
        settle(game);
        game.playerTwo.endTurn();
        settle(game);
      }
    }
  });
});
