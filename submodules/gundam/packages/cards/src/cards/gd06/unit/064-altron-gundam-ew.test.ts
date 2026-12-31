import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  createMockBase,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { expectBlockerAbility } from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { gd06AltronGundamEw064 } from "./064-altron-gundam-ew.ts";

/** @behavioral-proof complete */
describe("Altron Gundam (EW) (GD06-064)", () => {
  describePlayLimits(gd06AltronGundamEw064, 3, 3);
  describe("<Blocker> (Rest this Unit to change the attack target to it.)", () => {
    it("blocks an attack", () => expectBlockerAbility(gd06AltronGundamEw064));
  });
  describe("While an enemy Unit that is Lv.5 or higher is in play, this Unit gets AP+3.", () => {
    it.each([4, 5, 6])("checks only enemy Units in play (level %i)", (level) => {
      const game = GundamTestEngine.create(
        {
          play: [gd06AltronGundamEw064, createMockUnit({ level: 6 })],
        },
        {
          play: [{ card: createMockUnit({ level, ap: 1, hp: 3 }), exhausted: true }],
          baseSection: [createMockBase({ level: 6 })],
          hand: [createMockUnit({ level: 6 })],
          trash: [createMockUnit({ level: 6 })],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expect(p.getVisibleCard(gd06AltronGundamEw064)?.effectiveAp).toBe(level >= 5 ? 6 : 3);
      const foe = op.getCardsInZone("battleArea")[0]!;
      expectSuccess(p.enterBattle(gd06AltronGundamEw064, foe));
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      expect(op.getCardsInZone("trash")).toContain(foe);
      expect(p.getVisibleCard(gd06AltronGundamEw064)?.effectiveAp).toBe(3);
    });
  });
});
