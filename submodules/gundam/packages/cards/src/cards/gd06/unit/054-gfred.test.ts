import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { expectSuppressionAbility } from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { gd06Gfred054 } from "./054-gfred.ts";

/** @behavioral-proof complete */
describe("GFreD (GD06-054)", () => {
  describePlayLimits(gd06Gfred054, 7, 6);

  describe("<Suppression>", () => {
    it("deals damage to the first two Shields together", () =>
      expectSuppressionAbility(gd06Gfred054));
  });
  describe("【Deploy】You may choose 1 of your Units and 1 enemy Unit. Deal 1 damage to them.", () => {
    function deploy({ noEnemy = false } = {}) {
      const ally = createMockUnit({ hp: 4 }),
        enemy = createMockUnit({ hp: 5 }),
        other = createMockUnit({ hp: 6 });
      const game = GundamTestEngine.create(
        {
          play: [ally],
          hand: [gd06Gfred054],
          resourceArea: [...activeResources(6), ...restedResources(1)],
          deck: 5,
        },
        { play: noEnemy ? [] : [enemy, other], deck: 5 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.deployUnit(gd06Gfred054));
      expect(p.getCardZone(gd06Gfred054)).toBe(`battleArea:${PLAYER_ONE}`);
      const [friend, self] = p.getCardsInZone("battleArea"),
        [first, second] = op.getCardsInZone("battleArea");
      function optional(accept: boolean) {
        const choice = p.getBoardView().pendingChoice;
        if (choice?.kind !== "optional") throw new Error("Missing optional pair");
        expectSuccess(p.resolveEffect({ optionalAnswers: { [choice.directiveIndex]: accept } }));
      }
      return {
        p,
        op,
        ally,
        enemy,
        other,
        friend: friend!,
        self: self!,
        first: first!,
        second: second!,
        optional,
      };
    }
    it("offers one combined choice and deals exactly one to both selected Units", () => {
      const { p, op, ally, enemy, other, friend, self, first, second, optional } = deploy();
      optional(true);
      expect(p.getBoardView().pendingChoice).toMatchObject({
        kind: "targetSelection",
        minTargets: 2,
        maxTargets: 2,
        groups: [{ legalTargetIds: [friend, self] }, { legalTargetIds: [first, second] }],
      });
      expectSuccess(p.resolveEffect({ targets: [friend, first] }));
      expect(p.getDamage(ally)).toBe(1);
      expect(op.getDamage(enemy)).toBe(1);
      expect(p.getDamage(gd06Gfred054)).toBe(0);
      expect(op.getDamage(other)).toBe(0);
    });
    it("can damage the newly deployed Unit with the second enemy", () => {
      const { p, op, ally, enemy, other, self, second, optional } = deploy();
      optional(true);
      expectSuccess(p.resolveEffect({ targets: [self, second] }));
      expect(p.getDamage(gd06Gfred054)).toBe(1);
      expect(op.getDamage(other)).toBe(1);
      expect(p.getDamage(ally)).toBe(0);
      expect(op.getDamage(enemy)).toBe(0);
    });
    it("rejects two enemies and resolves with opposite sides", () => {
      const { p, first, second, self, optional } = deploy();
      optional(true);
      expectFailure(p.resolveEffect({ targets: [first, second] }), "WRONG_TARGET_COUNT");
      expectSuccess(p.resolveEffect({ targets: [self, second] }));
    });
    it("declining skips damage on both sides", () => {
      const { p, op, ally, enemy, optional } = deploy();
      optional(false);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(p.getDamage(ally)).toBe(0);
      expect(op.getDamage(enemy)).toBe(0);
    });
    it("does not offer a friendly-only choice without an enemy (Q522)", () => {
      const { p, ally } = deploy({ noEnemy: true });
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(p.getDamage(ally)).toBe(0);
      expect(p.getDamage(gd06Gfred054)).toBe(0);
    });
  });
});
