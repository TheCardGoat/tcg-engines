import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectCombat,
} from "@tcg/flesh-and-blood-engine/testing";
import { kickbackRed, kickbackYellow, kickbackBlue } from "./kickback.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { grindingGearsBlue } from "../actions/grinding-gears.ts";

describe("Kickback (OBK074) AAA", () => {
  describe.each([
    [kickbackRed, 3],
    [kickbackYellow, 2],
    [kickbackBlue, 1],
  ] as const)("%s", (card, power) => {
    it.each([true, false])(
      "tracks the optional boost separately from combat power, boosted = %s",
      (boost) => {
        const game = FabTestEngine.start(
          {
            hero: bravo,
            hand: [card],
            deck: 6,
            deckTop: [grindingGearsBlue],
            resourcePoints: 1,
            actionPoints: 1,
          },
          { hero: dash, hand: [], life: 20, deck: 6 },
          FAB_MANUAL_HARNESS,
        );
        const Bravo = game.as(bravo);
        Bravo.playAttack(card, { boost });
        expectCombat(game).toHaveAttackPower(power);
        expectCombat(game).toHaveKeyword("stealth");
        game.closeCombat({ ordering: "listed" });
        expectFabPlayer(game.as(dash)).toHaveLife(20 - power);
        expectFabPlayer(Bravo).toHaveAP(boost ? 1 : 0);
        expect(Bravo.zone("banished")).toHaveLength(boost ? 1 : 0);
      },
    );
  });
});
