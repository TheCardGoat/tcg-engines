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
import { gd06NeoLorrnokeSWindamJetStriker041 } from "./041-neo-lorrnoke-s-windam-jet-striker.ts";

/** @behavioral-proof complete */
describe("Neo Lorrnoke's Windam (Jet Striker) (GD06-041)", () => {
  describePlayLimits(gd06NeoLorrnokeSWindamJetStriker041, 4, 3);
  describe("【Deploy】Choose 1 enemy Unit with 5 or less AP. Deal 1 damage to it.", () => {
    function setup(values: number[]) {
      const game = GundamTestEngine.create(
        {
          hand: [gd06NeoLorrnokeSWindamJetStriker041],
          play: [createMockUnit({ ap: 1, hp: 3 })],
          resourceArea: [...activeResources(3), ...restedResources(1)],
        },
        {
          play: values.map((value) => createMockUnit({ hp: 4, ap: value })),
          baseSection: [createMockBase({ hp: 3 })],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const own = p.getCardsInZone("battleArea")[0]!,
        base = op.getCardsInZone("baseSection")[0]!;
      expectSuccess(p.deployUnit(gd06NeoLorrnokeSWindamJetStriker041));
      return { p, op, own, base, ids: op.getCardsInZone("battleArea") };
    }
    it.each([0, 1])("selects just enemy Unit %i at or below 5 AP", (i) => {
      const { p, op, own, base, ids } = setup([4, 5, 6]);
      chooseSingleTarget(p, op, ids.slice(0, 2), ids[i]!, [own, base, ids[2]!]);
      expect(ids.map((id) => op.getDamage(id))).toEqual(i === 0 ? [1, 0, 0] : [0, 1, 0]);
      expect(p.getDamage(own)).toBe(0);
      expect(op.getDamage(base)).toBe(0);
    });
    it("still deploys when only a higher AP enemy is in play", () => {
      const { p, op, ids } = setup([6]);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(p.getCardZone(gd06NeoLorrnokeSWindamJetStriker041)).toBe(`battleArea:${PLAYER_ONE}`);
      expect(op.getDamage(ids[0]!)).toBe(0);
      expect(op.isExhausted(ids[0]!)).toBe(false);
    });
  });
});
