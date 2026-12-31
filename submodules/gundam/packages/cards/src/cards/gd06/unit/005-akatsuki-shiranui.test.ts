import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import {
  chooseSingleTarget,
  answerOptional,
} from "../../../test-helpers/target-choice-test-helpers.ts";
import { gd06AkatsukiShiranui005 } from "./005-akatsuki-shiranui.ts";

/** @behavioral-proof complete */
describe("Akatsuki (Shiranui) (GD06-005)", () => {
  describePlayLimits(gd06AkatsukiShiranui005, 6, 5);
  describe("【Attack】You may choose 1 damaged enemy Unit that is Lv.5 or lower. Return it to its owner's hand.", () => {
    function attack() {
      const game = GundamTestEngine.create(
        {
          play: [gd06AkatsukiShiranui005, { card: createMockUnit({ hp: 3, level: 2 }), damage: 1 }],
        },
        {
          play: [
            { card: createMockUnit({ level: 4, hp: 3 }), damage: 1 },
            { card: createMockUnit({ level: 5, hp: 4 }), damage: 2, exhausted: true },
            { card: createMockUnit({ level: 6, hp: 3 }), damage: 1 },
            createMockUnit({ level: 3 }),
          ],
          shieldArea: [createMockUnit()],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = op.getCardsInZone("battleArea");
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expectSuccess(p.enterBattle(gd06AkatsukiShiranui005, "direct"));
      return { p, op, ids };
    }
    it.each([0, 1])("returns one damaged enemy of Lv.5 or less (%i) before blocking", (i) => {
      const { p, op, ids } = attack();
      answerOptional(p, true);
      const target = ids[i]!;
      chooseSingleTarget(p, op, ids.slice(0, 2), target, [
        ...ids.slice(2),
        p.getCardsInZone("battleArea")[1]!,
      ]);
      expect(op.getHand()).toEqual([target]);
      expect(op.getDamage(target)).toBe(0);
      expect(op.getCardsInZone("battleArea")).toEqual(ids.filter((id) => id !== target));
      expectSuccess(op.passBlock());
    });
    it("can decline without a return or another target prompt", () => {
      const { p, op, ids } = attack();
      answerOptional(p, false);
      expect(op.getHand()).toEqual([]);
      expect(op.getCardsInZone("battleArea")).toEqual(ids);
      expectSuccess(op.passBlock());
    });
  });
});
