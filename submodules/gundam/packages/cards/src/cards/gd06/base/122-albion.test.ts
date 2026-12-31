import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { describeBaseShield } from "../../../test-helpers/base-behavior-test-helpers.ts";
import { gd06Albion122 } from "./122-albion.ts";

/** @behavioral-proof complete */
describe("Albion (GD06-122)", () => {
  describePlayLimits(gd06Albion122, 2, 1);
  describeBaseShield(gd06Albion122, "enemyUnit");
  describe("【Deploy】Add 1 of your Shields to your hand. Then, choose 1 enemy Unit that is Lv.2 or lower. Return it to its owner's hand.", () => {
    it.each([0, 1])("takes one Shield and returns only enemy %i of Lv.2 or less", (i) => {
      const game = GundamTestEngine.create(
        {
          hand: [gd06Albion122],
          play: [createMockUnit({ level: 1 })],
          shieldArea: [createMockUnit(), createMockPilot()],
          resourceArea: activeResources(2),
        },
        { play: [1, 2, 3].map((level) => createMockUnit({ level })) },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = op.getCardsInZone("battleArea"),
        shields = p.getCardsInZone("shieldArea");
      expectSuccess(p.deployBase(gd06Albion122));
      expect(p.shieldCount()).toBe(1);
      expect(shields).toContain(p.getHand()[0]);
      chooseSingleTarget(p, op, ids.slice(0, 2), ids[i]!, [
        ids[2]!,
        p.getCardsInZone("battleArea")[0]!,
      ]);
      expect(p.shieldCount()).toBe(1);
      expect(p.getHand()).toHaveLength(1);
      expect(shields).toContain(p.getHand()[0]);
      expect(op.getHand()).toEqual([ids[i]]);
      expect(op.getCardsInZone("battleArea")).toEqual(ids.filter((id) => id !== ids[i]));
    });
  });
});
