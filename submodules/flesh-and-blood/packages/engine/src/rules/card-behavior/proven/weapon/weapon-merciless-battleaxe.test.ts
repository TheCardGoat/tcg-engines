/** DYN068 grants overpower only when the attack exceeds twice its base power. */
import { expectCombat } from "../../../../testing/fluent-assert.ts";
import { dorinthea } from "../../../../../../cards/src/cards/heroes/dorinthea.ts";
import {
  sharpenSteelRed,
  sharpenSteelBlue,
} from "../../../../../../cards/src/cards/actions/sharpen-steel.ts";
import { describe, expect, it } from "vitest";
import { FabTestEngine } from "../../../../testing/test-engine.ts";
import { bravo, dash, nimblismBlue } from "../../../fixtures.ts";

import { mercilessBattleaxe } from "../../../../../../cards/src/cards/weapons/merciless-battleaxe.ts";
import { swiftstrikeBracers } from "../../../../../../cards/src/cards/equipment/swiftstrike-bracers.ts";
import { bitteringThornsBlue } from "../../../../../../cards/src/cards/actions/bittering-thorns.ts";

const LIFE = 40;

describe("merciless-battleaxe (DYN068)", () => {
  it("a1: 3{r} → 3-power attack; a2 unbuffed 3{p} ≤ 6 → no overpower", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        weapon1: [mercilessBattleaxe],
        hand: [],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, life: LIFE, deck: 6 },
      { autoPassPriority: false },
    );
    const Bravo = game.as(bravo);
    const Opp = game.as(dash);
    const lifeBefore = Opp.life();
    Bravo.must.activate(mercilessBattleaxe);
    game.advanceCombatTo("defend");
    expectCombat(game).toHaveAttackPower(3).notToHaveKeyword("overpower");
    game.helpers.resolveRestOfCombat();
    expect(Opp.life()).toBe(lifeBefore - 3);
  });

  it("a1 boundary: 2{r} is insufficient → activation illegal", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        weapon1: [mercilessBattleaxe],
        hand: [],
        resourcePoints: 2,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, life: LIFE, deck: 6 },
    );
    const Bravo = game.as(bravo);

    expect(() => Bravo.activate(mercilessBattleaxe)).toThrow();
  });

  it("a2 exact-threshold boundary: buffed to exactly 6{p} (2× base) → STILL no overpower", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        weapon1: [mercilessBattleaxe],
        arms: [swiftstrikeBracers],
        hand: [nimblismBlue, bitteringThornsBlue],
        resourcePoints: 4,
        actionPoints: 3,
        deck: 6,
      },
      { hero: dash, life: LIFE, deck: 6 },
      { autoPassPriority: false },
    );
    const Bravo = game.as(bravo);
    const Opp = game.as(dash);
    const lifeBefore = Opp.life();
    Bravo.must.play(nimblismBlue);
    game.helpers.resolveUntilIdle({ ordering: "listed" });
    Bravo.must.playAttack(bitteringThornsBlue);
    game.helpers.resolveRestOfCombat();
    // Nimblism adds one to the 2-power attack. The hit adds one to the axe.
    expect(Opp.life()).toBe(lifeBefore - 3);

    // Destroy the Bracers after Thorns so the axe is the next attack.
    Bravo.must.activate(swiftstrikeBracers);
    game.helpers.resolveUntilIdle({ ordering: "listed" });
    Bravo.must.activate(mercilessBattleaxe);
    game.advanceCombatTo("defend");
    expectCombat(game).toHaveAttackPower(6).notToHaveKeyword("overpower");
    game.helpers.resolveRestOfCombat();
    expect(Opp.life()).toBe(lifeBefore - 9);
  });

  it("two Sharpen Steels raise the 3-power axe to 7, granting overpower", () => {
    const game = FabTestEngine.start(
      {
        hero: dorinthea,
        weapon1: [mercilessBattleaxe],
        hand: [sharpenSteelRed, sharpenSteelBlue],
        resourcePoints: 3,
        deck: 6,
      },
      { hero: dash, life: LIFE, deck: 6 },
      { autoPassPriority: false },
    );
    const Dorinthea = game.as(dorinthea);
    for (const buff of [sharpenSteelRed, sharpenSteelBlue]) {
      Dorinthea.must.play(buff);
      game.helpers.resolveUntilIdle({ ordering: "listed" });
    }
    Dorinthea.must.activate(mercilessBattleaxe);
    game.advanceCombatTo("defend");
    expectCombat(game).toHaveAttackPower(7).toHaveKeyword("overpower");
    game.helpers.resolveRestOfCombat();
    expect(game.as(dash).life()).toBe(LIFE - 7);
  });
});
