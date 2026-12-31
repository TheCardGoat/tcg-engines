import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";

import { gd06GundamGp01fb001 } from "./001-gundam-gp01fb.ts";

/** @behavioral-proof complete */
describe("Gundam GP01Fb (GD06-001)", () => {
  describePlayLimits(gd06GundamGp01fb001, 5, 4);

  // Both abilities refer to this Unit. Neither makes a separate target choice.
  describe("【Once per Turn】When this Unit is attacked, draw 1.", () => {
    function defense() {
      const first = createMockUnit({ ap: 1, hp: 8 }),
        second = createMockUnit({ ap: 1, hp: 8 }),
        other = createMockUnit({ ap: 1, hp: 8 });
      const engine = GundamTestEngine.create(
        { play: [first, second] },
        {
          play: [
            { card: gd06GundamGp01fb001, exhausted: true },
            { card: other, exhausted: true },
          ],
          deck: 6,
        },
      );
      const p2 = engine.asPlayer(PLAYER_TWO);
      return {
        first,
        second,
        otherId: p2.getCardsInZone("battleArea")[1]!,
        p1: engine.asPlayer(PLAYER_ONE),
        p2,
      };
    }
    it("draws at declaration, before the block step", () => {
      const { p1, p2, first } = defense();
      expectSuccess(p1.enterBattle(first, p2.getCardsInZone("battleArea")[0]!));
      expect(p2.getHand()).toHaveLength(1);
      expect(p2.getCardsInZone("deck")).toHaveLength(5);
      expect(p2.getDamage(gd06GundamGp01fb001)).toBe(0);
      expect(p1.getHand()).toHaveLength(0);
    });
    it("does not draw twice when two attackers choose it this turn", () => {
      const { p1, p2, first, second } = defense();
      expectSuccess(p1.enterBattle(first, p2.getCardsInZone("battleArea")[0]!));
      expectSuccess(p2.passBlock());
      expectSuccess(p2.passBattleAction());
      expectSuccess(p1.passBattleAction());
      expect(p2.getDamage(gd06GundamGp01fb001)).toBe(1);
      expectSuccess(p1.enterBattle(second, p2.getCardsInZone("battleArea")[0]!));
      expect(p2.getHand()).toHaveLength(1);
    });
    it("an attack on another Unit does not consume the trigger", () => {
      const { p1, p2, first, otherId, second } = defense();
      expectSuccess(p1.enterBattle(first, otherId));
      expect(p2.getHand()).toHaveLength(0);
      expectSuccess(p2.passBlock());
      expectSuccess(p2.passBattleAction());
      expectSuccess(p1.passBattleAction());
      expectSuccess(p1.enterBattle(second, p2.getCardsInZone("battleArea")[0]!));
      expect(p2.getHand()).toHaveLength(1);
    });
    it("ignores an attack on the player", () => {
      const { p1, p2, first } = defense();
      expectSuccess(p1.enterBattle(first, "direct"));
      expect(p2.getHand()).toHaveLength(0);
    });
  });
  describe("【During Pair】This Unit gains<High-Maneuver>.", () => {
    function attack() {
      const pilot = createMockPilot({ name: "Unlinked Pilot" });
      const blocker = createMockUnit({ keywordEffects: [{ keyword: "Blocker" }] });
      const engine = GundamTestEngine.create(
        { play: [gd06GundamGp01fb001], hand: [pilot], deck: 5, resourceArea: activeResources(1) },
        { play: [blocker] },
      );
      return { pilot, blocker, p1: engine.asPlayer(PLAYER_ONE), p2: engine.asPlayer(PLAYER_TWO) };
    }
    it("prevents a block with a non-Link Pilot and does not draw for attacking", () => {
      const { p1, p2, pilot, blocker } = attack();
      expectSuccess(p1.assignPilot(pilot, gd06GundamGp01fb001));
      expectSuccess(p1.enterBattle(gd06GundamGp01fb001, "direct"));
      expectFailure(p2.declareBlock(blocker), "CANNOT_BLOCK_HIGH_MANEUVER");
      expect(p2.isExhausted(blocker)).toBe(false);
      expect(p1.getHand()).toHaveLength(0);
    });
    it("allows a block while unpaired", () => {
      const { p1, p2, blocker } = attack();
      expectSuccess(p1.enterBattle(gd06GundamGp01fb001, "direct"));
      expectSuccess(p2.declareBlock(blocker));
      expect(p2.isExhausted(blocker)).toBe(true);
    });
    it("deploys unpaired for four at level five", () => {
      const p = GundamTestEngine.create({
        hand: [gd06GundamGp01fb001],
        resourceArea: [...activeResources(4), ...restedResources(1)],
      }).asPlayer(PLAYER_ONE);
      expectSuccess(p.deployUnit(gd06GundamGp01fb001));
      expect(p.getCardZone(gd06GundamGp01fb001)).toBe(`battleArea:${PLAYER_ONE}`);
      expect(p.getPilotId(gd06GundamGp01fb001)).toBeUndefined();
    });
  });
});
