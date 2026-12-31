import { describe, it } from "vitest";
import {
  expectCombat,
  expectFabPlayer,
  expectFabCard,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { kissOfDeathRed } from "./kiss-of-death.ts";
import { chivalryBlue } from "../blocks/chivalry.ts";
import { markOfTheBlackWidowRed } from "./mark-of-the-black-widow.ts";
import { takeUpTheMantleYellow } from "../attack-reactions/take-up-the-mantle.ts";
import { dash } from "../heroes/dash.ts";
import { bravo } from "../heroes/bravo.ts";
import { creepRed } from "./creep.ts";
import { scuttleTheCanalRed } from "./scuttle-the-canal.ts";
import { brutalAssaultBlue } from "../shared/test-recipients.ts";
import { horrorsOfThePastYellow } from "./horrors-of-the-past.ts";

/**
 * Horrors of the Past (AAC022) — Assassin Action Attack, 2{p}/3{d}. Stealth.
 * Printed: When this attacks, it gets the base abilities of the last attack
 * action card with stealth you control on the combat chain.
 */

describe("Horrors of the Past (AAC022) AAA", () => {
  it("acquires the last stealth hit ability even when an intervening attack lacks stealth", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [kissOfDeathRed, brutalAssaultBlue, horrorsOfThePastYellow],
        resourcePoints: 2,
        actionPoints: 3,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const actor = game.as(bravo);
    actor.playAttack(kissOfDeathRed);
    game.advanceCombatTo("resolution");
    expectFabPlayer(game.as(dash)).toHaveLife(16);
    actor.playAttack(brutalAssaultBlue);
    game.advanceCombatTo("resolution");
    expectFabPlayer(game.as(dash)).toHaveLife(12);
    actor.playAttack(horrorsOfThePastYellow);
    expectCombat(game).toHaveAttackPower(2);
    game.helpers.resolveRestOfCombat();
    expectFabPlayer(game.as(dash)).toHaveLife(9);
  });

  // Judge article "Slipping Through the Stages", 12 December 2025.
  it("keeps Kiss of Death's hit effect after Take Up the Mantle copies Mark of the Black Widow", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [kissOfDeathRed, horrorsOfThePastYellow, takeUpTheMantleYellow],
        graveyard: [markOfTheBlackWidowRed],
        actionPoints: 2,
        deck: 6,
      },
      { hero: dash, hand: [chivalryBlue, brutalAssaultBlue], life: 20, marked: true, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const actor = game.as(bravo);
    const defender = game.as(dash);
    actor.playAttack(kissOfDeathRed);
    defender.defendWith(chivalryBlue);
    game.advanceCombatTo("resolution");
    expectFabPlayer(defender).toHaveLife(20);
    expectFabPlayer(defender).toBeMarked();
    actor.playAttack(horrorsOfThePastYellow);
    game.advanceCombatTo("reaction");
    actor.play(takeUpTheMantleYellow, { targetCard: horrorsOfThePastYellow });
    game.advanceToDecision(actor, "boolean");
    actor.accept();
    if (game.getState().decision?.kind === "entity-target")
      actor.targetRequired(markOfTheBlackWidowRed);
    expectFabCard(actor, markOfTheBlackWidowRed).toBeBanished();
    expectCombat(game).toHaveAttackPower(6);
    game.closeCombat({ optionals: "decline", ordering: "listed" });
    expectFabPlayer(defender).toHaveLife(13);
    expectFabCard(defender, brutalAssaultBlue).toBeBanished();
  });

  it("uses only the most recent stealth card's base abilities, excluding its gained go again", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [creepRed, kissOfDeathRed, horrorsOfThePastYellow],
        actionPoints: 3,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const actor = game.as(bravo);
    actor.playAttack(creepRed);
    game.advanceCombatTo("resolution");
    actor.playAttack(kissOfDeathRed);
    expectCombat(game).toHaveKeyword("go-again");
    game.advanceCombatTo("resolution");
    actor.playAttack(horrorsOfThePastYellow);
    expectCombat(game).notToHaveKeyword("go-again");
    game.helpers.resolveRestOfCombat();
    expectFabPlayer(game.as(dash)).toHaveLife(10);
  });

  it("does not trigger an acquired when-this-attacks ability retroactively", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [creepRed, horrorsOfThePastYellow, scuttleTheCanalRed],
        actionPoints: 3,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);

    Bravo.playAttack(creepRed);
    game.advanceCombatTo("resolution");
    Bravo.playAttack(horrorsOfThePastYellow);
    game.advanceCombatTo("resolution");
    Bravo.playAttack(scuttleTheCanalRed);
    game.advanceCombatTo("defend");

    // CR 6.6.5a. The copied Creep ability was acquired after the attack event.
    expectCombat(game).notToHaveKeyword("go-again");
  });

  it("boundary: first-chain Horrors does not grant go again to a later stealth attack", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [horrorsOfThePastYellow, scuttleTheCanalRed],
        actionPoints: 2,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);

    Bravo.playAttack(horrorsOfThePastYellow);
    game.advanceCombatTo("resolution");
    Bravo.playAttack(scuttleTheCanalRed);
    game.advanceCombatTo("defend");

    expectCombat(game).notToHaveKeyword("go-again");
  });

  it("timing: a non-stealth last attack is not copied", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [brutalAssaultBlue, horrorsOfThePastYellow],
        resourcePoints: 2,
        actionPoints: 2,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);

    Bravo.playAttack(brutalAssaultBlue);
    game.advanceCombatTo("resolution");
    Bravo.playAttack(horrorsOfThePastYellow);
    game.advanceCombatTo("defend");

    expectCombat(game).toHaveAttackPower(2);
  });
});
