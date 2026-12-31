import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectCombat,
} from "@tcg/flesh-and-blood-engine/testing";
import {
  rocketPoweredArrowRed,
  rocketPoweredArrowYellow,
  rocketPoweredArrowBlue,
} from "./rocket-powered-arrow.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { grindingGearsBlue } from "../actions/grinding-gears.ts";
import { deathDealer } from "../weapons/death-dealer.ts";

describe("Rocket-Powered Arrow (OBK091) AAA", () => {
  describe.each([
    [rocketPoweredArrowRed, 5],
    [rocketPoweredArrowYellow, 4],
    [rocketPoweredArrowBlue, 3],
  ] as const)("%s", (card, power) => {
    it.each([true, false])(
      "tracks the optional boost separately from combat power, boosted = %s",
      (boost) => {
        const game = FabTestEngine.start(
          {
            hero: bravo,
            hand: [],
            weapon1: [deathDealer],
            arsenal: [card],
            deck: 6,
            deckTop: [grindingGearsBlue],
            resourcePoints: 1,
            actionPoints: 1,
          },
          { hero: dash, hand: [], life: 20, deck: 6 },
          FAB_MANUAL_HARNESS,
        );
        const Bravo = game.as(bravo);
        Bravo.playAttack(card, { boost, from: "arsenal" });
        expectCombat(game).toHaveAttackPower(power);

        game.closeCombat({ ordering: "listed" });
        expectFabPlayer(game.as(dash)).toHaveLife(20 - power);
        expectFabPlayer(Bravo).toHaveAP(boost ? 1 : 0);
        expect(Bravo.zone("banished")).toHaveLength(boost ? 1 : 0);
      },
    );
  });
});
