import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectCombat,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { desperateDriveRed, desperateDriveYellow, desperateDriveBlue } from "./desperate-drive.ts";
import { arakni } from "../heroes/arakni.ts";
import { dash } from "../heroes/dash.ts";

describe("Desperate Drive (MPA073) AAA", () => {
  describe.each([
    [desperateDriveRed, 3],
    [desperateDriveYellow, 2],
    [desperateDriveBlue, 1],
  ] as const)("%s", (card, power) => {
    it.each([true, false])("tracks infection on controller, infected = %s", (infected) => {
      const game = FabTestEngine.start(
        {
          hero: arakni,
          hand: [card],
          arena: infected ? [fabToken("inertia")] : [],
          actionPoints: 1,
          resourcePoints: 0,
          deck: 6,
        },
        { hero: dash, hand: [], arena: !infected ? [fabToken("inertia")] : [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Arakni = game.as(arakni);
      Arakni.playAttack(card);
      expectCombat(game).toHaveAttackPower(power);
      game.closeCombat();
      expectFabPlayer(Arakni).toHaveAP(infected ? 1 : 0);
    });
  });
});
