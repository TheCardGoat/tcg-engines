import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectCombat,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { feverishStrikeRed, feverishStrikeYellow, feverishStrikeBlue } from "./feverish-strike.ts";
import { arakni } from "../heroes/arakni.ts";
import { dash } from "../heroes/dash.ts";

describe("Feverish Strike (MPA036) AAA", () => {
  describe.each([
    [feverishStrikeRed, 6],
    [feverishStrikeYellow, 5],
    [feverishStrikeBlue, 4],
  ] as const)("%s", (card, power) => {
    it.each([true, false])("tracks infection on controller, infected = %s", (infected) => {
      const game = FabTestEngine.start(
        {
          hero: arakni,
          hand: [card],
          arena: infected ? [fabToken("inertia")] : [],
          actionPoints: 1,
          resourcePoints: 2,
          deck: 6,
        },
        { hero: dash, hand: [], arena: !infected ? [fabToken("inertia")] : [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Arakni = game.as(arakni);
      Arakni.playAttack(card);
      expectCombat(game).toHaveAttackPower(power + (infected ? 1 : 0));
      game.closeCombat();
      expectFabPlayer(Arakni).toHaveAP(0);
    });
  });
});
