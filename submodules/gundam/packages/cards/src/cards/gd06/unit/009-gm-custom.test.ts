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
import {
  chooseSingleTarget,
  answerOptional,
} from "../../../test-helpers/target-choice-test-helpers.ts";
import { gd06GmCustom009 } from "./009-gm-custom.ts";

/** @behavioral-proof complete */
describe("GM Custom (GD06-009)", () => {
  describePlayLimits(gd06GmCustom009, 3, 2);
  describe("【Deploy】You may choose 1 enemy Unit with 1 HP. Return it to its owner's hand.", () => {
    function deploy() {
      const ally = createMockUnit({ hp: 1, traits: ["zeon"] });
      const game = GundamTestEngine.create(
        {
          play: [ally],
          hand: [gd06GmCustom009],
          resourceArea: [...activeResources(2), ...restedResources(1)],
        },
        {
          play: [
            createMockUnit({ hp: 1, traits: ["alphacide"] }),
            { card: createMockUnit({ hp: 2 }), damage: 1, exhausted: true },
            createMockUnit({ hp: 2 }),
          ],
          baseSection: [createMockBase({ hp: 1 })],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = op.getCardsInZone("battleArea");
      expectSuccess(p.deployUnit(gd06GmCustom009));
      return { p, op, ids };
    }
    it.each([0, 1])("Q96 returns the chosen enemy %i using current HP", (i) => {
      const { p, op, ids } = deploy();
      answerOptional(p, true);
      const target = ids[i]!;
      chooseSingleTarget(p, op, ids.slice(0, 2), target, [
        ids[2]!,
        p.getCardsInZone("battleArea")[0]!,
        op.getCardsInZone("baseSection")[0]!,
      ]);
      expect(op.getHand()).toEqual([target]);
      expect(p.getHand()).toEqual([]);
      expect(op.getCardsInZone("battleArea")).toEqual(ids.filter((id) => id !== target));
      expect(op.getDamage(target)).toBe(0);
    });
    it("can decline the return", () => {
      const { p, op, ids } = deploy();
      answerOptional(p, false);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(op.getCardsInZone("battleArea")).toEqual(ids);
      expect(op.getHand()).toEqual([]);
    });
  });
});
