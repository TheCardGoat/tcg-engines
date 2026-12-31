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
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { st12TwoUnicorns015 } from "./015-two-unicorns.ts";

/** @behavioral-proof complete */
describe("Two Unicorns (ST12-015)", () => {
  describeCommandLimits(st12TwoUnicorns015, 4, 1, "action");
  describe("【Action】When playing this card, choose 1 of the following effects and activate it：", () => {
    function setup(levels = [2, 3, 5], friendly = true) {
      const engine = GundamTestEngine.create(
        {
          hand: [st12TwoUnicorns015],
          play: friendly ? [createMockUnit({ level: 1, hp: 4 })] : [],
          resourceArea: [...activeResources(1), ...restedResources(3)],
        },
        { play: levels.map((level) => createMockUnit({ level, hp: 4 })) },
      );
      const p1 = engine.asPlayer(PLAYER_ONE),
        p2 = engine.asPlayer(PLAYER_TWO);
      expectSuccess(p1.passPhase());
      expectSuccess(p2.passActionStep());
      return {
        p1,
        p2,
        ally: p1.getCardsInZone("battleArea")[0]!,
        enemies: p2.getCardsInZone("battleArea"),
      };
    }
    function choose(index: number) {
      const x = setup();
      expectSuccess(x.p1.playCommand(st12TwoUnicorns015));
      expect(x.p1.getBoardView().pendingChoice).toMatchObject({
        kind: "chooseOne",
        options: [{ index: 0 }, { index: 1 }],
      });
      expectSuccess(x.p1.resolveEffect({ chooseOneAnswers: { 0: index } }));
      expect(x.p1.getBoardView().pendingChoice?.kind).toBe("targetSelection");
      return x;
    }
    describe("■Choose 1 enemy Unit that is Lv.2 or lower. Destroy it.", () => {
      it("destroys the level two enemy without damaging the ally", () => {
        const { p1, p2, enemies, ally } = choose(0);
        expectSuccess(p1.resolveEffect({ targets: [enemies[0]!] }));
        expect(p2.getCardZone(enemies[0]!)).toBe(`trash:${PLAYER_TWO}`);
        expect(p2.getDamage(enemies[2]!)).toBe(0);
        expect(p1.getDamage(ally)).toBe(0);
        expect(p1.getCardZone(st12TwoUnicorns015)).toBe(`trash:${PLAYER_ONE}`);
      });
      it("cannot destroy the level three enemy or a friendly level one Unit", () => {
        const { p1, enemies, ally } = choose(0);
        expectFailure(p1.resolveEffect({ targets: [enemies[1]!] }), "ILLEGAL_TARGET");
        expectFailure(p1.resolveEffect({ targets: [ally] }), "ILLEGAL_TARGET");
        expectSuccess(p1.resolveEffect({ targets: [enemies[0]!] }));
      });
      it("rejects the destruction mode with only a level five enemy", () => {
        const { p1, ally, enemies } = setup([5]);
        expectSuccess(p1.playCommand(st12TwoUnicorns015));
        expect(p1.getBoardView().pendingChoice).toMatchObject({
          kind: "chooseOne",
          options: [{ index: 1 }],
        });
        expectFailure(p1.resolveEffect({ chooseOneAnswers: { 0: 0 } }), "NO_LEGAL_TARGETS");
        expectSuccess(p1.resolveEffect({ chooseOneAnswers: { 0: 1 } }));
        expectSuccess(p1.resolveEffect({ targets: [ally, enemies[0]!] }));
      });
    });
    describe("■Choose 1 friendly Unit and 1 enemy Unit that is Lv.5 or higher. Deal 2 damage to them.", () => {
      it("deals two to each chosen Unit and checks level only for the enemy", () => {
        const { p1, p2, ally, enemies } = choose(1);
        expectSuccess(p1.resolveEffect({ targets: [ally, enemies[2]!] }));
        expect(p1.getDamage(ally)).toBe(2);
        expect(p2.getDamage(enemies[2]!)).toBe(2);
        expect(p2.getDamage(enemies[0]!)).toBe(0);
        expect(p1.getCardZone(st12TwoUnicorns015)).toBe(`trash:${PLAYER_ONE}`);
        expect(p1.getBoardView().pendingChoice).toBeUndefined();
      });
      it("does not apply the first half on an illegal second target", () => {
        const { p1, p2, ally, enemies } = choose(1);
        expectFailure(p1.resolveEffect({ targets: [ally, enemies[1]!] }), "ILLEGAL_TARGET");
        expect(p1.getDamage(ally)).toBe(0);
        expect(p2.getDamage(enemies[1]!)).toBe(0);
        expectSuccess(p1.resolveEffect({ targets: [ally, enemies[2]!] }));
      });
      it("rejects two enemy targets", () => {
        const { p1, ally, enemies } = choose(1);
        expectFailure(p1.resolveEffect({ targets: [enemies[1]!, enemies[2]!] }), "ILLEGAL_TARGET");
        expectSuccess(p1.resolveEffect({ targets: [ally, enemies[2]!] }));
      });
      it("removes the damage mode without a friendly Unit", () => {
        const { p1, enemies } = setup([2, 5], false);
        expectSuccess(p1.playCommand(st12TwoUnicorns015));
        expect(p1.getBoardView().pendingChoice).toMatchObject({
          kind: "chooseOne",
          options: [{ index: 0 }],
        });
        expectSuccess(p1.resolveEffect({ chooseOneAnswers: { 0: 0 } }));
        expectSuccess(p1.resolveEffect({ targets: [enemies[0]!] }));
      });
      it("does not cast when neither mode is legal", () => {
        const { p1 } = setup([3, 4]);
        expectFailure(p1.playCommand(st12TwoUnicorns015), "NO_LEGAL_TARGETS");
        expect(p1.getHand()).toHaveLength(1);
      });
    });
  });
});
