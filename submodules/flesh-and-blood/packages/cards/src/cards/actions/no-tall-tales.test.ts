import { describe, it } from "vitest";
import {
  expectCombat,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { quicken } from "../tokens/quicken.ts";
import { snatchRed } from "./snatch.ts";
import { bravo } from "../heroes/bravo.ts";
import { comeToFightRed, comeToFightYellow } from "./come-to-fight.ts";
import { nimblismBlue, nimblismRed } from "./nimblism.ts";
import { scarForAScarRed } from "./scar-for-a-scar.ts";
import { noTallTalesYellow } from "./no-tall-tales.ts";

/**
 * No Tall Tales (SUP170) — Guardian Action - Attack, cost 0, 3{p}, 3{d}.
 * Printed: "If this has {p} greater than its base, it gets +1{p}.
 * Tower - If this has 13 or more {p}, it gets \"When this hits a hero, cards
 * they own lose and can't get go again during their next action phase.\""
 */

describe("No Tall Tales (SUP170) AAA", () => {
  it("happy: at printed 3{p} the attack stays 3{p}", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [noTallTalesYellow],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );

    game.as(bravo).playAttack(noTallTalesYellow);
    game.advanceCombatTo("defend");
    expectCombat(game).toHaveAttackPower(3);
  });

  it("boundary: Nimblism makes {p} greater than base, then this gets +1 more (5 total)", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [nimblismBlue, noTallTalesYellow],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);

    Bravo.play(nimblismBlue);
    game.helpers.resolveUntilIdle();
    Bravo.playAttack(noTallTalesYellow);
    game.advanceCombatTo("defend");
    expectCombat(game).toHaveAttackPower(5);
  });

  it("timing: at 3{p} Tower does not strip go again on the defender's next action phase", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [noTallTalesYellow],
        actionPoints: 1,
        deck: 6,
      },
      {
        hero: dash,
        hand: [nimblismBlue],
        life: 20,
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);

    Bravo.playAttack(noTallTalesYellow);
    game.helpers.resolveRestOfCombat();
    expectFabPlayer(Dash).toHaveLife(17);

    Bravo.endTurn();
    game.helpers.untilIdle();
    Dash.play(nimblismBlue);
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Dash).toHaveAP(1);
  });

  function hitWithNoTallTales(power: number) {
    const boost = power === 13 ? comeToFightRed : comeToFightYellow;
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [nimblismRed, nimblismRed, boost, noTallTalesYellow],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [nimblismBlue, scarForAScarRed], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    // Resolve the two copies of Nimblism by instance, then Come to Fight.
    for (const action of [...Bravo.cardsIn("hand", nimblismRed), boost]) {
      Bravo.must.play(action);
      game.untilIdle();
    }
    Bravo.playAttack(noTallTalesYellow);
    // 3 base, +6 from Nimblism, +2 or +3 from Come to Fight and +1 for exceeding base.
    expectCombat(game).toHaveAttackPower(power);
    game.closeCombat();
    expectFabPlayer(Dash).toHaveLife(20 - power);
    Bravo.endTurn();
    game.untilIdle();
    return { game, Bravo, Dash };
  }

  it.each([12, 13])(
    "at %i power, the restriction on printed go again lasts at most one action phase",
    (power) => {
      const { game, Bravo, Dash } = hitWithNoTallTales(power);
      Dash.must.play(nimblismBlue);
      game.untilIdle();
      expectFabPlayer(Dash).toHaveAP(power === 13 ? 0 : 1);
      Dash.endTurn();
      game.untilIdle();
      Bravo.endTurn();
      game.untilIdle();
      Dash.playAttack(scarForAScarRed);
      expectCombat(game).toHaveKeyword("go-again");
      game.closeCombat();
      expectFabPlayer(Dash).toHaveAP(1);
    },
  );

  it.each([12, 13])(
    "at %i power, only a Tower hit prevents Scar for a Scar from gaining go again",
    (power) => {
      const { game, Dash } = hitWithNoTallTales(power);
      // Dash is behind on life, so Scar for a Scar tries to grant go again.
      Dash.playAttack(scarForAScarRed);
      if (power === 13) expectCombat(game).notToHaveKeyword("go-again");
      else expectCombat(game).toHaveKeyword("go-again");
      game.closeCombat();
      expectFabPlayer(Dash).toHaveAP(power === 13 ? 0 : 1);
    },
  );

  function hitWithTower() {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [nimblismRed, nimblismRed, nimblismRed, noTallTalesYellow],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [nimblismBlue, snatchRed], arena: [quicken], life: 20, deck: 8 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);

    for (let i = 0; i < 3; i++) {
      Bravo.play(nimblismRed);
      game.passBoth();
    }
    Bravo.playAttack(noTallTalesYellow);
    expectCombat(game).toHaveAttackPower(13);
    game.closeCombat();

    expectFabPlayer(Dash).toHaveLife(7);
    Bravo.endTurn();
    game.untilIdle();
    return { game, Bravo, Dash };
  }

  it("removes printed go again on the next action phase after a hit at exactly 13 power", () => {
    const { game, Dash } = hitWithTower();
    Dash.play(nimblismBlue);
    game.passBoth();
    expectFabPlayer(Dash).toHaveAP(0);
  });

  it("blocks Quicken from granting go again to a card during that action phase", () => {
    const { game, Dash } = hitWithTower();
    Dash.playAttack(snatchRed);
    game.passBoth();
    expectCombat(game).notToHaveKeyword("go-again");
    game.closeCombat();
    expectFabPlayer(Dash).toHaveAP(0);
  });

  it("allows Quicken to grant go again on a later turn", () => {
    const { game, Bravo, Dash } = hitWithTower();
    Dash.endTurn();
    game.untilIdle();
    Bravo.endTurn();
    game.untilIdle();

    Dash.playAttack(snatchRed);
    game.passBoth();
    expectCombat(game).toHaveKeyword("go-again");
    game.closeCombat();
    expectFabPlayer(Dash).toHaveAP(1);
  });
});
