import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectCombat,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { kano } from "../heroes/kano.ts";
import { dash } from "../heroes/dash.ts";
import { snapdragonScalers } from "../equipment/snapdragon-scalers.ts";
import { lightningSurgeRed } from "../actions/lightning-surge.ts";
import { headJabRed } from "../actions/head-jab.ts";
import { ionChargedYellow } from "./ion-charged.ts";

/**
 * Ion Charged Yellow (PEN242) — Lightning Instant.
 *
 * Printed: Until end of turn, Lightning and Elemental attacks get +1{p}
 * while they have go again.
 */

describe("Ion Charged (PEN242) AAA", () => {
  it.each([true, false])(
    "checks go again on a later Lightning Surge (arsenal=%s)",
    (fromArsenal) => {
      const game = FabTestEngine.start(
        {
          hero: kano,
          hand: fromArsenal ? [ionChargedYellow] : [ionChargedYellow, lightningSurgeRed],
          arsenal: fromArsenal ? [lightningSurgeRed] : [],
          resourcePoints: 2,
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Kano = game.as(kano);
      const Dash = game.as(dash);

      Kano.play(ionChargedYellow);
      game.helpers.resolveUntilIdle();

      // Lightning Surge gains go again only when played from arsenal.
      Kano.playAttack(lightningSurgeRed, { from: fromArsenal ? "arsenal" : "hand" });
      game.advanceUntil({ stopAt: "defend" });
      expectCombat(game).toHaveAttackPower(fromArsenal ? 5 : 4); // no GA -> no boost
      Dash.defendWith();
      game.helpers.resolveUntilIdle();

      expectFabPlayer(Dash).toHaveLife(fromArsenal ? 15 : 16);
      expectFabPlayer(Kano).toHaveAP(fromArsenal ? 1 : 0);
    },
  );
  it("adds power as soon as the attack gains go again from Snapdragon Scalers", () => {
    const game = FabTestEngine.start(
      {
        hero: kano,
        legs: [snapdragonScalers],
        hand: [ionChargedYellow, lightningSurgeRed],
        resourcePoints: 2,
        deck: 6,
      },
      { hero: dash, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Kano = game.as(kano);
    Kano.play(ionChargedYellow);
    game.helpers.resolveUntilIdle();
    Kano.attackWith(lightningSurgeRed);
    game.advanceCombatTo("reaction");
    expectCombat(game).toHaveAttackPower(4);
    Kano.activate(snapdragonScalers);
    game.passBoth();
    expectCombat(game).toHaveKeyword("go-again");
    expectCombat(game).toHaveAttackPower(5);
    game.helpers.resolveRestOfCombat();
    expectFabPlayer(game.as(dash)).toHaveLife(15);
  });
  it("can apply to both the opponent's current attack and a later attack", () => {
    const game = FabTestEngine.start(
      {
        hero: kano,
        arsenal: [lightningSurgeRed],
        hand: [lightningSurgeRed],
        legs: [snapdragonScalers],
        deck: 6,
      },
      { hero: dash, hand: [ionChargedYellow], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Kano = game.as(kano);
    const Dash = game.as(dash);
    Kano.attackWith(lightningSurgeRed, { from: "arsenal" });
    game.toReaction();
    game.helpers.passPriorityTo(Dash);
    Dash.play(ionChargedYellow);
    game.helpers.resolveUntilIdle();
    game.helpers.resolveRestOfCombat();
    expectFabPlayer(Dash).toHaveLife(15);
    Kano.attackWith(lightningSurgeRed);
    game.advanceCombatTo("reaction");
    expectCombat(game).toHaveAttackPower(4);
    Kano.activate(snapdragonScalers);
    game.passBoth();
    expectCombat(game).toHaveAttackPower(5);
    game.helpers.resolveRestOfCombat();
    expectFabPlayer(Dash).toHaveLife(10);
  });
  it("does not improve a generic attack with go again", () => {
    const game = FabTestEngine.start(
      { hero: kano, hand: [ionChargedYellow, headJabRed], resourcePoints: 2, deck: 6 },
      { hero: dash, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Kano = game.as(kano);
    Kano.play(ionChargedYellow);
    game.helpers.resolveUntilIdle();
    Kano.playAttack(headJabRed, { stopAt: "defend" });
    expectCombat(game).toHaveAttackPower(3);
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(Kano).toHaveAP(1); // 20 - 2
  });
});
