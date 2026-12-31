import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { gd06CoreBase045 } from "./045-core-base.ts";

/** @behavioral-proof complete */
describe("Core Base (GD06-045)", () => {
  describePlayLimits(gd06CoreBase045, 3, 2);
  describe("【Destroyed】Choose 1 enemy Unit that is Lv.5 or lower. Deal 1 damage to it.", () => {
    function battle(ap: number) {
      const defender = createMockUnit({ level: 6, ap, hp: 8 });
      const game = GundamTestEngine.create(
        {
          play: [gd06CoreBase045, createMockUnit({ level: 1 })],
        },
        {
          play: [
            createMockUnit({ level: 4, hp: 3 }),
            createMockUnit({ level: 5, hp: 4 }),
            { card: defender, exhausted: true },
          ],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = op.getCardsInZone("battleArea");
      expectSuccess(p.enterBattle(gd06CoreBase045, ids[2]!));
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      return { p, op, ids };
    }
    it.each([0, 1])("after destruction, damages the chosen enemy of Lv.5 or lower (%i)", (i) => {
      const { p, op, ids } = battle(2);
      expect(p.getCardZone(gd06CoreBase045)).toBe(`trash:${PLAYER_ONE}`);
      chooseSingleTarget(p, op, ids.slice(0, 2), ids[i]!, [
        ids[2]!,
        p.getCardsInZone("battleArea")[0]!,
      ]);
      expect(ids.map((id) => op.getDamage(id))).toEqual(i === 0 ? [1, 0, 3] : [0, 1, 3]);
    });
    it("does not trigger when damaged but still in play", () => {
      const { p, op, ids } = battle(1);
      expect(p.getDamage(gd06CoreBase045)).toBe(1);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(ids.map((id) => op.getDamage(id))).toEqual([0, 0, 3]);
    });
  });
});
