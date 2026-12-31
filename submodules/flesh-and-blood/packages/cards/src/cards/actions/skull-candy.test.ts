import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { skullCandyBlue } from "./skull-candy.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";
import { prowlRed } from "../actions/prowl.ts";

describe("Skull Candy (LSS029) AAA", () => {
  it("equips once from hand and pays by destroying the equipped card", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [skullCandyBlue], resourcePoints: 3, actionPoints: 3, deck: 6 },
      { hero: dash, hand: [prowlRed], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.play(skullCandyBlue);
    game.untilIdle();
    expectFabCard(Bravo, skullCandyBlue).toBeIn("head");
    expectFabPlayer(Bravo).toHaveAP(2).toHaveResourceCount(0);
    Bravo.activate(skullCandyBlue);
    Bravo.targetRequired(Dash);
    game.untilIdle({ entityTargets: "maximum" });
    expectFabCard(Bravo, skullCandyBlue).toBeIn("graveyard");
    expectFabPlayer(Bravo).toHaveAP(2);
    expectFabCard(Dash, prowlRed).toBeIn("graveyard");
  });
  it("takes a Battleworn counter when defending", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [woundingBlowRed], deck: 6, actionPoints: 1 },
      { hero: bravo, head: [skullCandyBlue], hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    game.as(dash).playAttack(woundingBlowRed);
    Bravo.defendWith(skullCandyBlue);
    game.closeCombat();
    expectFabCard(Bravo, skullCandyBlue).toBeIn("head").toHaveDefenseCounters(-1);
    expectFabPlayer(Bravo).toHaveLife(18);
  });
});
