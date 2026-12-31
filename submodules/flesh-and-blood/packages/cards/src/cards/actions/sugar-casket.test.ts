import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { sugarCasketBlue } from "./sugar-casket.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";

describe("Sugar Casket (LSS030) AAA", () => {
  it("equips once from hand and pays by destroying the equipped card", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [sugarCasketBlue], resourcePoints: 3, actionPoints: 3, deck: 6 },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.play(sugarCasketBlue);
    game.untilIdle();
    expectFabCard(Bravo, sugarCasketBlue).toBeIn("chest");
    expectFabPlayer(Bravo).toHaveAP(2).toHaveResourceCount(0);
    Bravo.activate(sugarCasketBlue);
    game.untilIdle({ entityTargets: "maximum" });
    expectFabCard(Bravo, sugarCasketBlue).toBeIn("graveyard");
    expectFabPlayer(Bravo).toHaveAP(2);
    expectFabPlayer(Bravo).toHaveResourceCount(3);
  });
  it("takes a Battleworn counter when defending", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [woundingBlowRed], deck: 6, actionPoints: 1 },
      { hero: bravo, chest: [sugarCasketBlue], hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    game.as(dash).playAttack(woundingBlowRed);
    Bravo.defendWith(sugarCasketBlue);
    game.closeCombat();
    expectFabCard(Bravo, sugarCasketBlue).toBeIn("chest").toHaveDefenseCounters(-1);
    expectFabPlayer(Bravo).toHaveLife(18);
  });
});
