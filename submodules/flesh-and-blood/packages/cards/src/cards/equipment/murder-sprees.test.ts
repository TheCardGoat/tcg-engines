import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { murderSprees } from "./murder-sprees.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { eradicateYellow } from "../actions/eradicate.ts";
import { wageGoldYellow } from "../actions/wage-gold.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Murder Sprees (MPA016) AAA", () => {
  it.each([true, false])(
    "returns one action point on the first completion only, twice = %s",
    (twice) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          legs: [murderSprees],
          hand: [eradicateYellow],
          resourcePoints: 1,
          actionPoints: 1,
          deck: 6,
        },
        {
          hero: dash,
          hand: [],
          deck: twice ? [wageGoldYellow, wageGoldYellow] : [snatchRed],
          life: 20,
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      Bravo.activate(murderSprees);
      game.untilIdle();
      expectFabPlayer(Bravo).toHaveAP(1);
      Bravo.playAttack(eradicateYellow);
      game.closeCombat({ ordering: "listed" });
      expectFabPlayer(Bravo)
        .toHaveTokenCount("silver", twice ? 2 : 0)
        .toHaveAP(twice ? 1 : 0);
    },
  );
});
