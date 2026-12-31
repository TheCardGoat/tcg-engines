import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockBase,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { expectRepairAbility } from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { gd06KikerogaMsModeGq007 } from "./007-kikeroga-ms-mode-gq.ts";

/** @behavioral-proof complete */
describe("Kikeroga (MS Mode) (GQ) (GD06-007)", () => {
  describePlayLimits(gd06KikerogaMsModeGq007, 7, 5);
  describe("<Repair 2> (At the end of your turn, this Unit recovers the specified number of HP.)", () => {
    it("recovers 2 HP at the end of its turn", () =>
      expectRepairAbility(gd06KikerogaMsModeGq007, 2));
  });
  describe("【Deploy】Choose 1 rested enemy Unit. Deal 2 damage to it.", () => {
    it.each([0, 1])("deals 2 only to rested enemy %i", (i) => {
      const game = GundamTestEngine.create(
        {
          hand: [gd06KikerogaMsModeGq007],
          resourceArea: [...activeResources(5), ...restedResources(2)],
          play: [{ card: createMockUnit(), exhausted: true }],
        },
        {
          play: [true, true, false].map((exhausted) => ({
            card: createMockUnit({ hp: 4 }),
            exhausted,
          })),
          baseSection: [{ card: createMockBase({ hp: 6 }), exhausted: true }],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = op.getCardsInZone("battleArea");
      expectSuccess(p.deployUnit(gd06KikerogaMsModeGq007));
      chooseSingleTarget(p, op, ids.slice(0, 2), ids[i]!, [
        ids[2]!,
        op.getCardsInZone("baseSection")[0]!,
        p.getCardsInZone("battleArea")[0]!,
      ]);
      expect(ids.map((id) => op.getDamage(id))).toEqual(i === 0 ? [2, 0, 0] : [0, 2, 0]);
    });
  });
});
