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
import { gd06GquuuuuuxOmegaPsycommu006 } from "./006-gquuuuuux-omega-psycommu.ts";

/** @behavioral-proof complete */
describe("GQuuuuuuX (Omega Psycommu) (GD06-006)", () => {
  describePlayLimits(gd06GquuuuuuxOmegaPsycommu006, 5, 3);
  describe("【Deploy】If another friendly (Alphacide) Unit is in play, you may choose 1 enemy Unit with 3 or less HP. Return it to its owner's hand.", () => {
    function deploy(matches = true) {
      const ally = createMockUnit({ hp: 1, traits: [matches ? "alphacide" : "zeon"] });
      const game = GundamTestEngine.create(
        {
          play: [ally],
          hand: [gd06GquuuuuuxOmegaPsycommu006],
          resourceArea: [...activeResources(3), ...restedResources(2)],
        },
        {
          play: [
            createMockUnit({ hp: 1, traits: ["alphacide"] }),
            { card: createMockUnit({ hp: 4 }), damage: 1, exhausted: true },
            createMockUnit({ hp: 4 }),
          ],
          baseSection: [createMockBase({ hp: 1 })],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = op.getCardsInZone("battleArea");
      expectSuccess(p.deployUnit(gd06GquuuuuuxOmegaPsycommu006));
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
    it("does not count the source or an enemy Alphacide Unit", () => {
      const { p, op, ids } = deploy(false);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(op.getCardsInZone("battleArea")).toEqual(ids);
      expect(op.getHand()).toEqual([]);
    });
  });
});
