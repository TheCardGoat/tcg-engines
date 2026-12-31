import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { describeBaseShield } from "../../../test-helpers/base-behavior-test-helpers.ts";

import { gd06Argama125 } from "./125-argama.ts";

/** @behavioral-proof complete */
describe("Argama (GD06-125)", () => {
  describePlayLimits(gd06Argama125, 5, 1);
  describeBaseShield(gd06Argama125);
  describe("【Once per Turn】When this Base receives battle damage while you have a rested (AEUG) Unit in play, choose 1 enemy Unit. Deal 1 damage to it.", () => {
    function fight({ rested = true, aeug = true, breach = false, ap = 2 } = {}) {
      const attack = createMockUnit({
        ap,
        hp: 6,
        keywordEffects: breach ? [{ keyword: "Breach", value: 1 }] : [],
      });
      const other = createMockUnit({ ap: 1, hp: 5 });
      const friend = createMockUnit({ ap: 0, hp: 4, traits: aeug ? ["aeug"] : [] });
      const victim = createMockUnit({ ap: 0, hp: 1 });
      const engine = GundamTestEngine.create(
        { play: [attack, other] },
        {
          baseSection: [gd06Argama125],
          play: [
            { card: friend, exhausted: rested },
            { card: victim, exhausted: true },
          ],
        },
      );
      const p1 = engine.asPlayer(PLAYER_ONE),
        p2 = engine.asPlayer(PLAYER_TWO);
      const [first, second] = p1.getCardsInZone("battleArea");
      const battle = (id: string, target: string) => {
        expectSuccess(p1.enterBattle(id, target));
        expectSuccess(p2.passBlock());
        expectSuccess(p2.passBattleAction());
        expectSuccess(p1.passBattleAction());
      };
      battle(first!, breach ? p2.getCardsInZone("battleArea")[1]! : "direct");
      return {
        p1,
        p2,
        first: first!,
        second: second!,
        friend: p2.getCardsInZone("battleArea")[0]!,
        battle,
      };
    }
    it("the defending player can damage a non-attacking enemy and cannot trigger twice this turn", () => {
      const { p1, p2, first, second, battle } = fight();
      expect(p2.getDamage(gd06Argama125)).toBe(2);
      expect(p2.getBoardView().pendingChoice).toMatchObject({
        kind: "targetSelection",
        controllerId: PLAYER_TWO,
        legalTargetIds: [first, second],
      });
      expectSuccess(p2.resolveEffect({ targets: [second] }));
      expect(p1.getDamage(first)).toBe(0);
      expect(p1.getDamage(second)).toBe(1);
      battle(second, "direct");
      expect(p2.getDamage(gd06Argama125)).toBe(3);
      expect(p2.getBoardView().pendingChoice).toBeUndefined();
    });
    it("refuses a friendly Unit and can instead damage the attacker", () => {
      const { p1, p2, first, friend } = fight();
      expectFailure(p2.resolveEffect({ targets: [friend] }), "ILLEGAL_TARGET");
      expectSuccess(p2.resolveEffect({ targets: [first] }));
      expect(p1.getDamage(first)).toBe(1);
      expect(p2.getDamage(friend)).toBe(0);
    });
    it("triggers on lethal battle damage too", () => {
      const { p1, p2, first } = fight({ ap: 6 });
      expectSuccess(p2.resolveEffect({ targets: [first] }));
      expect(p2.getCardZone(gd06Argama125)).toBe(`trash:${PLAYER_TWO}`);
      expect(p1.getDamage(first)).toBe(1);
    });
    it.each([{ rested: false }, { aeug: false }])("requires a rested AEUG Unit %j", (options) => {
      const { p1, p2, first } = fight(options);
      expect(p2.getDamage(gd06Argama125)).toBe(2);
      expect(p1.getDamage(first)).toBe(0);
      expect(p2.getBoardView().pendingChoice).toBeUndefined();
    });
    it("Q547 Breach deals effect damage, even when the attacking Unit wins a battle", () => {
      const { p1, p2, first } = fight({ breach: true });
      expect(p2.getCardsInZone("battleArea")).toHaveLength(1);
      expect(p2.getDamage(gd06Argama125)).toBe(1);
      expect(p2.getBoardView().pendingChoice).toBeUndefined();
      expect(p1.getDamage(first)).toBe(0);
    });
  });
});
