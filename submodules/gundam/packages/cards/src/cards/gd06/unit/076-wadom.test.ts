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
import { gd06Wadom076 } from "./076-wadom.ts";

/** @behavioral-proof complete */
describe("WaDom (GD06-076)", () => {
  describePlayLimits(gd06Wadom076, 5, 4);
  describe("【Deploy】Choose 1 enemy Unit with 4 or less HP. Rest it.", () => {
    function setup(values: number[]) {
      const game = GundamTestEngine.create(
        {
          hand: [gd06Wadom076],
          play: [createMockUnit({ ap: 1, hp: 3 })],
          resourceArea: [...activeResources(4), ...restedResources(1)],
        },
        {
          play: values.map((value) => createMockUnit({ ap: 2, hp: value })),
          baseSection: [createMockBase({ hp: 3 })],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const own = p.getCardsInZone("battleArea")[0]!,
        base = op.getCardsInZone("baseSection")[0]!;
      expectSuccess(p.deployUnit(gd06Wadom076));
      return { p, op, own, base, ids: op.getCardsInZone("battleArea") };
    }
    it.each([0, 1])("selects just enemy Unit %i at or below 4 HP", (i) => {
      const { p, op, own, base, ids } = setup([3, 4, 5]);
      chooseSingleTarget(p, op, ids.slice(0, 2), ids[i]!, [own, base, ids[2]!]);
      expect(ids.map((id) => op.isExhausted(id))).toEqual(
        i === 0 ? [true, false, false] : [false, true, false],
      );
      expect(p.isExhausted(own)).toBe(false);
      expect(op.isExhausted(base)).toBe(false);
    });
    it("Q96: a damaged 6 HP Unit qualifies at 4 remaining HP and a 5 HP Unit does not", () => {
      const game = GundamTestEngine.create(
        {
          hand: [gd06Wadom076],
          resourceArea: activeResources(5),
        },
        {
          play: [
            { card: createMockUnit({ hp: 6 }), damage: 2 },
            { card: createMockUnit({ hp: 6 }), damage: 1 },
          ],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const [yes, no] = op.getCardsInZone("battleArea");
      expectSuccess(p.deployUnit(gd06Wadom076));
      chooseSingleTarget(p, op, [yes!], yes!, [no!]);
      expect(op.isExhausted(yes!)).toBe(true);
      expect(op.getDamage(yes!)).toBe(2);
      expect(op.isExhausted(no!)).toBe(false);
    });
    it("still deploys when only a higher HP enemy is in play", () => {
      const { p, op, ids } = setup([5]);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(p.getCardZone(gd06Wadom076)).toBe(`battleArea:${PLAYER_ONE}`);
      expect(op.getDamage(ids[0]!)).toBe(0);
      expect(op.isExhausted(ids[0]!)).toBe(false);
    });
  });
});
