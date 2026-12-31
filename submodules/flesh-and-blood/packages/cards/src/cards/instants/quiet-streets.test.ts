import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  expectCombat,
} from "@tcg/flesh-and-blood-engine/testing";
import { quietStreetsYellow } from "./quiet-streets.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";
import { nimblismBlue } from "../actions/nimblism.ts";
import { ironrotHelm } from "../equipment/ironrot-helm.ts";

describe("Quiet Streets (OBK070) AAA", () => {
  it("changes power on an unblocked attack", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [woundingBlowRed, quietStreetsYellow], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.playAttack(woundingBlowRed);
    game.toReaction("attacker");
    Bravo.play(quietStreetsYellow);
    game.closeCombat();
    expectFabPlayer(Dash).toHaveLife(19);
  });
  it.each([
    ["sample1", 1, 2, 20],
    ["sample5", 4, 0, 17],
  ] as const)(
    "picks the attack or the action defender, excluding armor, seed %s",
    (seed, power, defense, life) => {
      const game = FabTestEngine.start(
        { hero: bravo, hand: [woundingBlowRed, quietStreetsYellow], actionPoints: 1, deck: 6 },
        { hero: dash, hand: [nimblismBlue], head: [ironrotHelm], life: 20, deck: 6 },
        { ...FAB_MANUAL_HARNESS, seed },
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.playAttack(woundingBlowRed);
      Dash.defendWith(nimblismBlue, ironrotHelm);
      game.toReaction("attacker");
      Bravo.play(quietStreetsYellow);
      game.passBoth();
      // CR 2.0.3c. Nimblism cannot contribute negative defense or cancel the helm.
      expectCombat(game).toHaveAttackPower(power);
      expectFabCard(Dash, nimblismBlue).toHaveDefense(defense);
      expectFabCard(Dash, ironrotHelm).toHaveDefense(1);
      game.closeCombat();
      expectFabPlayer(Dash).toHaveLife(life);
    },
  );
});
