import { describe, expect, it } from "vitest";
import {
  expectCombat,
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { bravo } from "../heroes/bravo.ts";
import { comeToFightRed, comeToFightYellow } from "./come-to-fight.ts";
import { nimblismBlue, nimblismRed } from "./nimblism.ts";
import { cutOffAtTheKneesYellow } from "./cut-off-at-the-knees.ts";

/**
 * Cut Off at the Knees (SUP173) — Guardian Action - Attack, cost 0, 3{p}, 3{d}.
 * Printed: "If this has {p} greater than its base, it gets +1{p}.
 * Tower - If this has 13 or more {p}, it gets \"When this hits a hero, destroy
 * the top 3 cards of their deck.\""
 */

describe("Cut Off at the Knees (SUP173) AAA", () => {
  it("happy: at printed 3{p} the attack stays 3{p}", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [cutOffAtTheKneesYellow],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );

    game.as(bravo).playAttack(cutOffAtTheKneesYellow);
    game.advanceCombatTo("defend");
    expectCombat(game).toHaveAttackPower(3);
  });

  it("boundary: Nimblism makes {p} greater than base, then this gets +1 more (5 total)", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [nimblismBlue, cutOffAtTheKneesYellow],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);

    Bravo.play(nimblismBlue);
    game.helpers.resolveUntilIdle();
    Bravo.playAttack(cutOffAtTheKneesYellow);
    game.advanceCombatTo("defend");
    expectCombat(game).toHaveAttackPower(5);
  });

  it("timing: at 3{p} Tower does not destroy the top of the defending hero's deck", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [cutOffAtTheKneesYellow],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);

    Bravo.playAttack(cutOffAtTheKneesYellow);
    game.helpers.resolveRestOfCombat();

    expectFabPlayer(Dash).toHaveLife(17);
    expect(Dash.zone("deck")).toHaveLength(6);
    expect(Dash.zone("graveyard")).toHaveLength(0);
  });

  it.each([
    { boost: comeToFightYellow, power: 12, tower: false },
    { boost: comeToFightRed, power: 13, tower: true },
  ])(
    "tower only destroys the top three cards at 13 power ($power dealt)",
    ({ boost, power, tower }) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [nimblismRed, nimblismRed, boost, cutOffAtTheKneesYellow],
          resourcePoints: 1,
          actionPoints: 1,
          deck: 6,
        },
        {
          hero: dash,
          life: 20,
          deck: 2,
          deckTop: [nimblismBlue, nimblismRed, comeToFightRed, comeToFightYellow],
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      // Resolve the two copies of Nimblism by instance, then Come to Fight.
      for (const action of [...Bravo.cardsIn("hand", nimblismRed), boost]) {
        Bravo.must.play(action);
        game.untilIdle();
      }
      Bravo.playAttack(cutOffAtTheKneesYellow);
      // 3 base, +6 from Nimblism, +2 or +3 from Come to Fight and +1 for exceeding base.
      expectCombat(game).toHaveAttackPower(power);
      game.closeCombat();
      expectFabPlayer(Dash).toHaveLife(20 - power);
      expect(Dash.zone("deck")).toHaveLength(tower ? 3 : 6);
      expect(Dash.zone("graveyard")).toHaveLength(tower ? 3 : 0);
      if (tower) {
        for (const card of [nimblismRed, comeToFightRed, comeToFightYellow]) {
          expectFabCard(Dash, card).toBeIn("graveyard");
        }
      }
    },
  );
});
