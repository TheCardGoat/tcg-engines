import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { describeBaseShield } from "../../../test-helpers/base-behavior-test-helpers.ts";

import { gd065thLuna129 } from "./129-5th-luna.ts";

/** @behavioral-proof complete */
describe("5th Luna (GD06-129)", () => {
  describePlayLimits(gd065thLuna129, 4, 3);
  describeBaseShield(gd065thLuna129);
  describe("【Destroyed】If you have any Shields in play, deploy 1 [Axis]((Neo Zeon)･AP0･HP5) Base token.", () => {
    function fight(shields: number, ap = 2) {
      const units = [ap, 4, 1].map((ap) => createMockUnit({ ap, hp: 5 }));
      const engine = GundamTestEngine.create(
        { play: units, shieldArea: [createMockUnit()] },
        {
          baseSection: [gd065thLuna129],
          shieldArea: Array.from({ length: shields }, () => createMockUnit()),
        },
      );
      const p1 = engine.asPlayer(PLAYER_ONE),
        p2 = engine.asPlayer(PLAYER_TWO);
      const attack = (index: number) => {
        expectSuccess(p1.enterBattle(units[index]!, "direct"));
        expectSuccess(p2.passBlock());
        expectSuccess(p2.passBattleAction());
        expectSuccess(p1.passBattleAction());
        expect(p2.getBoardView().pendingChoice).toBeUndefined();
      };
      attack(0);
      return { p1, p2, attack };
    }
    it.each([1, 3])("replaces a destroyed Luna without consuming any of %i Shields", (shields) => {
      const { p1, p2 } = fight(shields);
      expect(p2.getCardZone(gd065thLuna129)).toBe(`trash:${PLAYER_TWO}`);
      expect(p1.getCardsInZone("baseSection")).toHaveLength(0);
      expect(p2.getCardsInZone("battleArea")).toHaveLength(0);
      const bases = p2.getCardsInZone("baseSection");
      expect(bases).toHaveLength(1);
      expect(p2.getVisibleDefinition(bases[0]!)).toMatchObject({
        type: "base",
        cardNumber: "T-037",
        name: "Axis",
        traits: ["neo zeon"],
        hp: 5,
        cost: 0,
        level: 0,
      });
      expect(p2.getVisibleCard(bases[0]!)).toMatchObject({
        ownerId: PLAYER_TWO,
        exhausted: false,
        damage: 0,
      });
      expect(p2.shieldCount()).toBe(shields);
    });
    it("Axis absorbs exactly five damage and leaves the board before the next Shield", () => {
      const { p2, attack } = fight(1);
      const axis = p2.getCardsInZone("baseSection")[0]!;
      attack(1);
      expect(p2.getDamage(axis)).toBe(4);
      attack(2);
      expect(p2.getCardsInZone("baseSection")).toHaveLength(0);
      expect(p2.getCardsInZone("trash")).not.toContain(axis);
      expect(p2.shieldCount()).toBe(1);
    });
    it("enemy Shields alone do not qualify", () => {
      const { p2 } = fight(0);
      expect(p2.getCardZone(gd065thLuna129)).toBe(`trash:${PLAYER_TWO}`);
      expect(p2.getCardsInZone("baseSection")).toHaveLength(0);
    });
    it("does not replace a damaged, surviving Base", () => {
      const { p2 } = fight(1, 1);
      expect(p2.getDamage(gd065thLuna129)).toBe(1);
      expect(p2.getCardZone(gd065thLuna129)).toBe(`baseSection:${PLAYER_TWO}`);
      expect(p2.getCardsInZone("baseSection")).toHaveLength(1);
    });
  });
});
