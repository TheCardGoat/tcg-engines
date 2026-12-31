import { describe, it, expect } from "vitest";
import {
  expectCombat,
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { nimblismBlue } from "./nimblism.ts";
import { snatchRed } from "./snatch.ts";
import { azalea } from "../heroes/azalea.ts";
import { bravo } from "../heroes/bravo.ts";
import { brutalAssaultBlue } from "../shared/test-recipients.ts";
import { threeOfAKindRed } from "./three-of-a-kind.ts";

/**
 * Three of a Kind Red (ARC044) — Ranger Action.
 *
 * Printed:
 *   Draw 3 cards. Until end of turn, you may only play cards from arsenal.
 *   Go again
 *
 */

describe("Three of a Kind (ARC044) AAA", () => {
  it("happy: draws 3 cards and go again refunds the action point", () => {
    const game = FabTestEngine.start(
      {
        hero: azalea,
        hand: [threeOfAKindRed],
        deckTop: [brutalAssaultBlue, brutalAssaultBlue, brutalAssaultBlue],
        deck: 3,
        resourcePoints: 1,
        actionPoints: 1,
      },
      { hero: bravo, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Azalea = game.as(azalea);

    Azalea.play(threeOfAKindRed);
    game.helpers.resolveUntilIdle({ optionalBoolean: false, entityTargets: "minimum" });

    expectFabPlayer(Azalea).toHaveHandCount(3);
    expectFabPlayer(Azalea).toHaveAP(1);
    expectFabCard(Azalea, threeOfAKindRed).toBeIn("graveyard");
  });

  it("a card just drawn from the deck cannot be played from hand this turn", () => {
    const game = FabTestEngine.start(
      {
        hero: azalea,
        hand: [threeOfAKindRed],
        deckTop: [brutalAssaultBlue, brutalAssaultBlue, brutalAssaultBlue],
        deck: 3,
        resourcePoints: 3,
        actionPoints: 1,
      },
      { hero: bravo, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Azalea = game.as(azalea);

    Azalea.play(threeOfAKindRed);
    game.helpers.resolveUntilIdle({ optionalBoolean: false, entityTargets: "minimum" });
    expectFabPlayer(Azalea).toHaveAP(1);

    expect(() => Azalea.play(brutalAssaultBlue)).toThrow(/requires this play to match/);
    expectFabPlayer(Azalea).toHaveHandCount(3);
    expectFabPlayer(Azalea).toHaveAP(1);
    expectFabPlayer(Azalea).toHaveResourceCount(2);
  });

  it("the restriction expires on the next turn", () => {
    const game = FabTestEngine.start(
      {
        hero: azalea,
        hand: [threeOfAKindRed],
        deckTop: [brutalAssaultBlue, nimblismBlue, snatchRed],
        deck: 6,
        resourcePoints: 1,
        actionPoints: 1,
      },
      { hero: bravo, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Azalea = game.as(azalea);
    Azalea.play(threeOfAKindRed);
    game.helpers.resolveUntilIdle();
    Azalea.endTurn();
    game.as(bravo).endTurn();
    Azalea.must.pitch(nimblismBlue).playAttack(brutalAssaultBlue);
    game.helpers.resolveUntilIdle();
    expectFabCard(Azalea, nimblismBlue).toBeIn("pitch");
    expectFabPlayer(game.as(bravo)).toHaveLife(16);
  });

  it("boundary: playing from arsenal remains legal under the restriction", () => {
    const game = FabTestEngine.start(
      {
        hero: azalea,
        hand: [threeOfAKindRed],
        arsenal: [brutalAssaultBlue],
        deckTop: [brutalAssaultBlue, brutalAssaultBlue, brutalAssaultBlue],
        deck: 3,
        resourcePoints: 3,
        actionPoints: 2,
      },
      { hero: bravo, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Azalea = game.as(azalea);

    Azalea.play(threeOfAKindRed);
    game.helpers.resolveUntilIdle({ optionalBoolean: false, entityTargets: "minimum" });

    expect(() => Azalea.play(brutalAssaultBlue)).toThrow(/requires this play to match/);
    Azalea.attackWith(brutalAssaultBlue, { from: "arsenal" });

    // The arsenal play resolved into combat; the drawn hand cards stayed put.
    expectCombat(game).toHaveAttackPower(4);
    expectFabPlayer(Azalea).toHaveHandCount(3);
  });
});
