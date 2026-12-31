import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockBase,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";

import { gd06GundamGp02a055 } from "./055-gundam-gp02a.ts";

/** @behavioral-proof complete */
describe("Gundam GP02A (GD06-055)", () => {
  describePlayLimits(gd06GundamGp02a055, 4, 2);

  // The player can refuse the damage. Neither directive asks for a target.
  describe("【During Pair】【Attack】You may deal 1 damage to this Unit. If you do, this Unit gains<Breach 2> during this battle.", () => {
    function fight({ paired = true, accept = true, hp = 3 } = {}) {
      const base = createMockBase({ hp: 5 }),
        defender = createMockUnit({ ap: 0, hp }),
        pilot = createMockPilot({ name: "Unlinked", apBonus: 0, hpBonus: 0 });
      const engine = GundamTestEngine.create(
        {
          hand: paired ? [pilot] : [],
          play: [gd06GundamGp02a055],
          resourceArea: activeResources(1),
        },
        { play: [{ card: defender, exhausted: true }], baseSection: [base] },
      );
      const p1 = engine.asPlayer(PLAYER_ONE),
        p2 = engine.asPlayer(PLAYER_TWO);
      if (paired) expectSuccess(p1.assignPilot(pilot, gd06GundamGp02a055));
      expectSuccess(p1.enterBattle(gd06GundamGp02a055, p2.getCardsInZone("battleArea")[0]!));
      expect(p1.getDamage(gd06GundamGp02a055)).toBe(0);
      if (paired) {
        expect(p1.getBoardView().pendingChoice).toMatchObject({
          kind: "optional",
          directiveIndex: 0,
        });
        expectSuccess(p1.resolveEffect({ optionalAnswers: { 0: accept } }));
      }
      expect(p1.getBoardView().pendingChoice).toBeUndefined();
      expectSuccess(p2.passBlock());
      expectSuccess(p2.passBattleAction());
      expectSuccess(p1.passBattleAction());
      expect(p1.getVisibleCard(gd06GundamGp02a055)?.keywords).not.toContain("Breach");
      return { p1, p2, base, defender };
    }
    it("takes exactly one damage and deals two to the Base on destruction", () => {
      const { p1, p2, base, defender } = fight();
      expect(p1.getDamage(gd06GundamGp02a055)).toBe(1);
      expect(p2.getCardZone(defender)).toBe(`trash:${PLAYER_TWO}`);
      expect(p2.getDamage(base)).toBe(2);
    });
    it("may decline both benefits and costs", () => {
      const { p1, p2, base } = fight({ accept: false });
      expect(p1.getDamage(gd06GundamGp02a055)).toBe(0);
      expect(p2.getDamage(base)).toBe(0);
    });
    it("does not offer the effect without a Pilot", () => {
      const { p1, p2, base } = fight({ paired: false });
      expect(p1.getDamage(gd06GundamGp02a055)).toBe(0);
      expect(p2.getDamage(base)).toBe(0);
    });
    it("pays damage without Breach damage when the defender survives", () => {
      const { p1, p2, base, defender } = fight({ hp: 5 });
      expect(p1.getDamage(gd06GundamGp02a055)).toBe(1);
      expect(p2.getDamage(defender)).toBe(4);
      expect(p2.getDamage(base)).toBe(0);
    });
    it("deploys with two active Resources at level four", () => {
      const p = GundamTestEngine.create({
        hand: [gd06GundamGp02a055],
        resourceArea: [...activeResources(2), ...restedResources(2)],
      }).asPlayer(PLAYER_ONE);
      expectSuccess(p.deployUnit(gd06GundamGp02a055));
      expect(p.getCardZone(gd06GundamGp02a055)).toBe(`battleArea:${PLAYER_ONE}`);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
    });
  });
});
