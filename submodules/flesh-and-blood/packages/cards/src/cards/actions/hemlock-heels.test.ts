import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  expectCombat,
} from "@tcg/flesh-and-blood-engine/testing";
import { hemlockHeelsBlue } from "./hemlock-heels.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";
import { prowlRed } from "../actions/prowl.ts";

describe("Hemlock Heels (LSS032) AAA", () => {
  it("equips once from hand and pays by destroying the equipped card", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [hemlockHeelsBlue, woundingBlowRed, prowlRed],
        resourcePoints: 3,
        actionPoints: 3,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.play(hemlockHeelsBlue);
    game.untilIdle();
    expectFabCard(Bravo, hemlockHeelsBlue).toBeIn("legs");
    expectFabPlayer(Bravo).toHaveAP(2).toHaveResourceCount(0);
    Bravo.activate(hemlockHeelsBlue);
    game.untilIdle({ entityTargets: "maximum" });
    expectFabCard(Bravo, hemlockHeelsBlue).toBeIn("graveyard");
    expectFabPlayer(Bravo).toHaveAP(2);
    Bravo.playAttack(woundingBlowRed);
    expectCombat(game).toHaveKeyword("dominate");
    game.closeCombat();
    Bravo.playAttack(prowlRed);
    expectCombat(game).toHaveKeyword("dominate");
    game.closeCombat();
    expectFabPlayer(Dash).toHaveLife(13);
  });
  it("takes a Battleworn counter when defending", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [woundingBlowRed], deck: 6, actionPoints: 1 },
      { hero: bravo, legs: [hemlockHeelsBlue], hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    game.as(dash).playAttack(woundingBlowRed);
    Bravo.defendWith(hemlockHeelsBlue);
    game.closeCombat();
    expectFabCard(Bravo, hemlockHeelsBlue).toBeIn("legs").toHaveDefenseCounters(-1);
    expectFabPlayer(Bravo).toHaveLife(18);
  });
});
