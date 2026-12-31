import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  createMockBase,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { expectBlockerAbility } from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { st14GearaDogaHeavyArmedType004 } from "./004-geara-doga-heavy-armed-type.ts";

/** @behavioral-proof complete */
describe("Geara Doga (Heavy Armed Type) (ST14-004)", () => {
  describePlayLimits(st14GearaDogaHeavyArmedType004, 1, 1);
  describe("<Blocker> (Rest this Unit to change the attack target to it.)", () => {
    it("can still block an attack", () => expectBlockerAbility(st14GearaDogaHeavyArmedType004));
  });
  describe("This Unit can't choose the enemy player as its attack target.", () => {
    it.each(["Base", "Shield", "player"] as const)(
      "Q465 forbids direct attacks against the %s",
      (kind) => {
        const game = GundamTestEngine.create(
          { play: [st14GearaDogaHeavyArmedType004] },
          {
            baseSection: kind === "Base" ? [createMockBase()] : [],
            shieldArea: kind === "Shield" ? [createMockUnit()] : [],
            play: [{ card: createMockUnit(), exhausted: true }, createMockUnit()],
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const [rested, active] = op.getCardsInZone("battleArea");
        expect(p.getLegalAttackTargets(st14GearaDogaHeavyArmedType004)).toEqual([rested]);
        expectFailure(p.enterBattle(st14GearaDogaHeavyArmedType004, "direct"));
        expectFailure(p.enterBattle(st14GearaDogaHeavyArmedType004, active!));
        expectSuccess(p.enterBattle(st14GearaDogaHeavyArmedType004, rested!));
      },
    );
  });
});
