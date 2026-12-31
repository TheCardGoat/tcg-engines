import { describe, expect, it } from "vitest";
import {
  expectFabCard,
  expectWait,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { bravo } from "../heroes/bravo.ts";
import { teklovossen } from "../heroes/teklovossen.ts";
import { tekloBaseHead } from "../equipment/teklo-base-head.ts";
import { meganeticLockwaveBlue } from "./meganetic-lockwave.ts";

import { ironrotGauntlet } from "../equipment/ironrot-gauntlet.ts";
import { ironrotHelm } from "../equipment/ironrot-helm.ts";
import { ironrotPlate } from "../equipment/ironrot-plate.ts";
import { glorySeeker } from "../equipment/glory-seeker.ts";
import { snatchRed } from "./snatch.ts";
import { headJabRed } from "./head-jab.ts";
import { woundingBlowBlue } from "./wounding-blow.ts";
import { tekloFoundryHeart } from "../equipment/teklo-foundry-heart.ts";

// EVO143, Bright Lights release notes. The chosen equipment is a requirement
// only while it can legally defend, even if other equipment could defend.
describe("Meganetic Lockwave (EVO143) AAA", () => {
  it("target selects two equipment, then the controller selects one of those two", () => {
    const game = FabTestEngine.start(
      {
        hero: teklovossen,
        hand: [meganeticLockwaveBlue, snatchRed],
        head: [tekloBaseHead],
        resourcePoints: 6,
        actionPoints: 1,
        deck: 6,
      },
      { hero: bravo, head: [ironrotHelm], arms: [ironrotGauntlet], chest: [ironrotPlate], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Teklo = game.as(teklovossen);
    const Bravo = game.as(bravo);
    Teklo.play(meganeticLockwaveBlue, { xValue: 2, target: Bravo.id });
    const pick = game.advanceToDecision(Bravo, "entity-target");
    expect(pick.min).toBe(2);
    expect(pick.max).toBe(2);
    expect(pick.candidates).toHaveLength(3);
    expectFabPlayer(Teklo).toHaveResourceCount(0);
    Bravo.target(ironrotHelm, ironrotGauntlet);
    const lock = game.advanceToDecision(Teklo, "entity-target");
    expect(lock.min).toBe(1);
    expect(lock.max).toBe(1);
    expect(lock.candidates).toHaveLength(2);
    expect(() => Teklo.target(ironrotPlate)).toThrow();
    Teklo.target(ironrotGauntlet);
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Teklo).toHaveAP(1);
    Teklo.attackWith(snatchRed);
    game.advanceCombatTo("defend");
    expect(Bravo.expectBlockRejected([]).errorCode).toBeDefined();
    expect(Bravo.expectBlockRejected(ironrotHelm).errorCode).toBeDefined();
    Bravo.defendWith(ironrotGauntlet);
    game.closeCombat();
  });

  it("boundary: X=0 does not select or require equipment and retains go again", () => {
    const game = FabTestEngine.start(
      { hero: teklovossen, hand: [meganeticLockwaveBlue, snatchRed], actionPoints: 1, deck: 6 },
      { hero: bravo, head: [ironrotHelm], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Teklo = game.as(teklovossen);
    const Bravo = game.as(bravo);
    Teklo.play(meganeticLockwaveBlue, { xValue: 0, target: Bravo.id });
    game.helpers.resolveUntilIdle();
    expectFabCard(Teklo, meganeticLockwaveBlue).toBeIn("graveyard");
    expectFabPlayer(Teklo).toHaveAP(1);
    Teklo.attackWith(snatchRed);
    game.advanceCombatTo("defend");
    Bravo.defendWith();
    game.closeCombat();
  });

  it("timing: XXX permits X=1 at five resources, even when the target has no equipment", () => {
    const game = FabTestEngine.start(
      {
        hero: teklovossen,
        hand: [meganeticLockwaveBlue],
        resourcePoints: 5,
        actionPoints: 1,
        deck: 6,
      },
      { hero: bravo, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Teklo = game.as(teklovossen);
    Teklo.exec({
      move: "begin-play",
      payload: { instanceId: Teklo.findCardInZone("hand", meganeticLockwaveBlue) },
    });
    expectWait(game).toHaveNumericRange(0, 1);
    game.answerDecision(Teklo.id, { kind: "numeric", value: 1 });
    Teklo.target(game.as(bravo));
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Teklo).toHaveResourceCount(2).toHaveAP(1);
  });

  it("fewer than X equipment means all available cards, never an empty set", () => {
    const game = FabTestEngine.start(
      {
        hero: teklovossen,
        hand: [meganeticLockwaveBlue, snatchRed],
        resourcePoints: 6,
        actionPoints: 1,
        deck: 6,
      },
      { hero: bravo, head: [ironrotHelm], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Teklo = game.as(teklovossen);
    const Bravo = game.as(bravo);
    Teklo.play(meganeticLockwaveBlue, { xValue: 2, target: Bravo.id });
    game.helpers.resolveUntilIdle();
    Teklo.attackWith(snatchRed);
    game.advanceCombatTo("defend");
    expect(Bravo.expectBlockRejected([]).errorCode).toBeDefined();
    Bravo.defendWith(ironrotHelm);
    game.closeCombat();
  });

  it("a selected card without defense never forces a substitute", () => {
    const game = FabTestEngine.start(
      {
        hero: teklovossen,
        hand: [meganeticLockwaveBlue, snatchRed],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      { hero: bravo, head: [glorySeeker], arms: [ironrotGauntlet], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Teklo = game.as(teklovossen);
    const Bravo = game.as(bravo);
    Teklo.play(meganeticLockwaveBlue, { xValue: 1, target: Bravo.id });
    game.advanceToDecision(Bravo, "entity-target");
    Bravo.target(glorySeeker);
    game.helpers.resolveUntilIdle();
    Teklo.attackWith(snatchRed);
    game.advanceCombatTo("defend");
    Bravo.defendWith();
    game.closeCombat();
  });

  it("the controller can target their own equipment", () => {
    const game = FabTestEngine.start(
      {
        hero: teklovossen,
        hand: [meganeticLockwaveBlue, snatchRed],
        head: [tekloBaseHead],
        arms: [ironrotGauntlet],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      { hero: bravo, head: [ironrotHelm], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Teklo = game.as(teklovossen);
    Teklo.play(meganeticLockwaveBlue, { xValue: 1, target: Teklo.id });
    const pick = game.advanceToDecision(Teklo, "entity-target");
    expect(pick.candidates).toHaveLength(2);
    Teklo.target(tekloBaseHead);
    game.helpers.resolveUntilIdle();
    Teklo.attackWith(snatchRed);
    game.advanceCombatTo("defend");
    game.as(bravo).defendWith();
    game.closeCombat();
  });

  it("a defending item rests on the chain and can be required again after the chain closes", () => {
    const game = FabTestEngine.start(
      {
        hero: teklovossen,
        hand: [meganeticLockwaveBlue, headJabRed, woundingBlowBlue, snatchRed],
        resourcePoints: 3,
        actionPoints: 3,
        deck: 6,
      },
      { hero: bravo, chest: [tekloFoundryHeart], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Teklo = game.as(teklovossen);
    const Bravo = game.as(bravo);
    Teklo.play(meganeticLockwaveBlue, { xValue: 1, target: Bravo.id });
    game.helpers.resolveUntilIdle();
    Teklo.attackWith(headJabRed);
    game.advanceCombatTo("defend");
    expect(Bravo.expectBlockRejected([]).errorCode).toBeDefined();
    Bravo.defendWith(tekloFoundryHeart);
    game.advanceCombatTo("resolution");
    Teklo.must.playAttack(woundingBlowBlue);
    game.advanceCombatTo("defend");
    Bravo.defendWith();
    game.closeCombat();
    expectFabCard(Bravo, tekloFoundryHeart).toBeIn("chest").toHaveDefenseCounters(-1);
    Teklo.attackWith(snatchRed);
    game.advanceCombatTo("defend");
    expect(Bravo.expectBlockRejected([]).errorCode).toBeDefined();
    Bravo.defendWith(tekloFoundryHeart);
    game.closeCombat();
  });
});
