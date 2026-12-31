import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  expectCombat,
} from "@tcg/flesh-and-blood-engine/testing";
import { tourneyHiltHolder } from "./tourney-hilt-holder.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { spiderSBite } from "../weapons/spider-s-bite.ts";
import { nerveScalpel } from "../weapons/nerve-scalpel.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";

describe("Tourney Hilt Holder (SPW007) AAA", () => {
  it("buffs this and later weapon attacks during the turn", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        weapon1: [spiderSBite],
        weapon2: [nerveScalpel],
        arms: [tourneyHiltHolder],
        hand: [],
        actionPoints: 1,
        resourcePoints: 4,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.activateAttack(spiderSBite);
    expectCombat(game).toHaveAttackPower(1);
    game.toReaction("attacker");
    Bravo.activate(tourneyHiltHolder);
    game.passBoth();
    expectFabCard(Bravo, tourneyHiltHolder).toBeIn("graveyard");
    expectCombat(game).toHaveAttackPower(2);
    game.closeCombat();
    Bravo.activateAttack(nerveScalpel);
    expectCombat(game).toHaveAttackPower(2);
    game.closeCombat();
    expectFabPlayer(game.as(dash)).toHaveLife(16);
  });
  it("does not buff a nonweapon attack", () => {
    const game = FabTestEngine.start(
      { hero: bravo, arms: [tourneyHiltHolder], hand: [woundingBlowRed], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.playAttack(woundingBlowRed);
    game.toReaction("attacker");
    Bravo.activate(tourneyHiltHolder);
    game.passBoth();
    expectFabCard(Bravo, tourneyHiltHolder).toBeIn("graveyard");
    expectCombat(game).toHaveAttackPower(4);
  });
});
