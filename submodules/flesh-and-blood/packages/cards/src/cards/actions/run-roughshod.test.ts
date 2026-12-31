import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectCombat,
  expectFabCard,
  expectFabPlayer,
  expectFabUnplayable,
} from "@tcg/flesh-and-blood-engine/testing";
import { bravo } from "../heroes/bravo.ts";
import { kayoBerserkerRunt } from "../heroes/kayo-berserker-runt.ts";
import { brutalAssaultRed, brutalAssaultYellow } from "./brutal-assault.ts";
import { primevalBellowRed } from "./primeval-bellow.ts";
import { runRoughshodBlue } from "./run-roughshod.ts";

describe("Run Roughshod (AKO024) AAA", () => {
  function discardToPrimevalBellow(power: 5 | 6) {
    const discard = power === 6 ? brutalAssaultRed : brutalAssaultYellow;
    const game = FabTestEngine.start(
      {
        hero: kayoBerserkerRunt,
        hand: [primevalBellowRed, discard],
        arsenal: [runRoughshodBlue],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 8,
      },
      { hero: bravo, hand: [], life: 20, deck: 8 },
      FAB_MANUAL_HARNESS,
    );
    const Kayo = game.as(kayoBerserkerRunt);
    expectFabCard(Kayo, discard).toHavePower(power);
    Kayo.must.play(primevalBellowRed);
    game.untilIdle();
    expectFabCard(Kayo, discard).toBeIn("graveyard");
    return { game, Kayo, Bravo: game.as(bravo) };
  }

  it("can attack after discarding a card with six power", () => {
    const { game, Kayo, Bravo } = discardToPrimevalBellow(6);
    Kayo.must.playFromArsenal(runRoughshodBlue);
    game.advanceUntil({ stopAt: "defend", optionals: "throw" });
    // Base 5 is below Kayo's threshold. Primeval Bellow adds 5 to current power.
    expectCombat(game).toHaveAttackPower(10);
    game.closeCombat();
    expectFabPlayer(Bravo).toHaveLife(10);
  });

  it("cannot play from hand before discarding a card", () => {
    const game = FabTestEngine.start(
      {
        hero: kayoBerserkerRunt,
        hand: [runRoughshodBlue],
        actionPoints: 1,
        resourcePoints: 1,
        deck: 6,
      },
      { hero: bravo, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Kayo = game.as(kayoBerserkerRunt);
    expectFabUnplayable(
      () => Kayo.playAttack(runRoughshodBlue),
      /play condition is not satisfied/i,
    );
    expectFabCard(Kayo, runRoughshodBlue).toBeIn("hand");
  });

  it("cannot attack after discarding a card with only five power", () => {
    const { Kayo } = discardToPrimevalBellow(5);
    expectFabUnplayable(
      () => Kayo.must.playFromArsenal(runRoughshodBlue),
      /play condition is not satisfied/i,
    );
    expectFabCard(Kayo, runRoughshodBlue).toBeIn("arsenal");
  });

  it("cannot use a qualifying discard from the previous turn", () => {
    const { game, Kayo, Bravo } = discardToPrimevalBellow(6);
    Kayo.endTurn();
    game.untilIdle();
    Bravo.endTurn();
    game.untilIdle();
    expectFabUnplayable(
      () => Kayo.must.playFromArsenal(runRoughshodBlue),
      /play condition is not satisfied/i,
    );
    expectFabCard(Kayo, runRoughshodBlue).toBeIn("arsenal");
  });
});
