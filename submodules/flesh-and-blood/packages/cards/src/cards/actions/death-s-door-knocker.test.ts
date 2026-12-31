import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { deathSDoorKnockerBlue } from "./death-s-door-knocker.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";
import { prowlRed } from "../actions/prowl.ts";

describe("Death's Door Knocker (LSS031) AAA", () => {
  it("equips once from hand and pays by destroying the equipped card", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [deathSDoorKnockerBlue, woundingBlowRed, prowlRed],
        resourcePoints: 3,
        actionPoints: 3,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.play(deathSDoorKnockerBlue);
    game.untilIdle();
    expectFabCard(Bravo, deathSDoorKnockerBlue).toBeIn("arms");
    expectFabPlayer(Bravo).toHaveAP(2).toHaveResourceCount(0);
    Bravo.activate(deathSDoorKnockerBlue);
    game.untilIdle({ entityTargets: "maximum" });
    expectFabCard(Bravo, deathSDoorKnockerBlue).toBeIn("graveyard");
    expectFabPlayer(Bravo).toHaveAP(2);
    Bravo.playAttack(woundingBlowRed);
    game.closeCombat();
    expectFabPlayer(Dash).toHaveLife(13);
    Bravo.playAttack(prowlRed);
    game.closeCombat();
    expectFabPlayer(Dash).toHaveLife(10);
  });
  it("takes a Battleworn counter when defending", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [woundingBlowRed], deck: 6, actionPoints: 1 },
      { hero: bravo, arms: [deathSDoorKnockerBlue], hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    game.as(dash).playAttack(woundingBlowRed);
    Bravo.defendWith(deathSDoorKnockerBlue);
    game.closeCombat();
    expectFabCard(Bravo, deathSDoorKnockerBlue).toBeIn("arms").toHaveDefenseCounters(-1);
    expectFabPlayer(Bravo).toHaveLife(18);
  });
});
