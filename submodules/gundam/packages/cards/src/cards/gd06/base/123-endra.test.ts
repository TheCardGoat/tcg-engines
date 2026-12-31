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

import { gd06Endra123 } from "./123-endra.ts";

/** @behavioral-proof complete */
describe("Endra (GD06-123)", () => {
  describePlayLimits(gd06Endra123, 4, 2);

  describe("【Burst】Deploy this card.", () => {
    function reveal(accept: boolean) {
      const attacker = createMockUnit({ ap: 1, keywordEffects: [{ keyword: "Blocker" }] });
      const game = GundamTestEngine.create(
        { play: [attacker] },
        { shieldArea: [gd06Endra123, createMockUnit()] },
      );
      const p1 = game.asPlayer(PLAYER_ONE),
        p2 = game.asPlayer(PLAYER_TWO);
      expectSuccess(p1.enterBattle(attacker, "direct"));
      expectSuccess(p2.passBlock());
      expectSuccess(p2.passBattleAction());
      expectSuccess(p1.passBattleAction());
      const prompt = p2.getBoardView().pendingChoice;
      if (prompt?.kind !== "optional") throw new Error("Missing Burst");
      expectSuccess(p2.resolveEffect({ optionalAnswers: { [prompt.directiveIndex]: accept } }));
      expect(p2.getBoardView().pendingChoice).toBeUndefined();
      expect(p1.getCardZone(attacker)).toBe(`battleArea:${PLAYER_ONE}`);
      return { p2, id: prompt.sourceCardId };
    }
    it("deploys and adds a Shield to hand on the opponent's turn", () => {
      const { p2, id } = reveal(true);
      expect(p2.getCardZone(id)).toBe(`baseSection:${PLAYER_TWO}`);
      expect(p2.getHand()).toHaveLength(1);
      expect(p2.getBoardView().players[PLAYER_TWO]?.shieldCount).toBe(0);
    });
    it("may decline deployment without adding another Shield", () => {
      const { p2, id } = reveal(false);
      expect(p2.getCardZone(id)).toBe(`trash:${PLAYER_TWO}`);
      expect(p2.getHand()).toHaveLength(0);
      expect(p2.getBoardView().players[PLAYER_TWO]?.shieldCount).toBe(1);
    });
  });
  describe("【Deploy】Add 1 of your Shields to your hand. Then, if it is your turn and you have a (Neo Zeon) Unit paired with a Pilot that is Lv.3 or lower in play, choose 1 enemy Unit with<Blocker> and 3 or less AP. Destroy it.", () => {
    function deploy({ level = 3, paired = true, trait = true, legal = true } = {}) {
      const pilot = createMockPilot({ level, apBonus: 0, hpBonus: 0, traits: ["neo zeon"] });
      const block = (ap: number) =>
        createMockUnit({ ap, keywordEffects: [{ keyword: "Blocker" }] });
      const host = createMockUnit({
        traits: trait ? ["neo zeon"] : [],
        level: 6,
        ap: 2,
        keywordEffects: [{ keyword: "Blocker" }],
      });
      const game = GundamTestEngine.create(
        {
          hand: [gd06Endra123, ...(paired ? [pilot] : [])],
          play: [host],
          resourceArea: [...activeResources(3), ...restedResources(1)],
          shieldArea: [createMockUnit(), createMockUnit()],
        },
        { play: [block(4), createMockUnit({ ap: 2 }), ...(legal ? [block(3)] : [])] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const [high, plain, target] = op.getCardsInZone("battleArea");
      if (paired) expectSuccess(p.assignPilot(pilot, host));
      expectSuccess(p.deployBase(gd06Endra123));
      expect(p.getCardZone(gd06Endra123)).toBe(`baseSection:${PLAYER_ONE}`);
      expect(p.getHand()).toHaveLength(1);
      expect(p.getBoardView().players[PLAYER_ONE]?.shieldCount).toBe(1);
      return {
        p,
        op,
        target: target!,
        high: high!,
        plain: plain!,
        friend: p.getCardsInZone("battleArea")[0]!,
      };
    }
    it("checks the Pilot's level and offers only the AP three enemy Blocker after taking a Shield", () => {
      const { p, op, target } = deploy();
      expect(p.getBoardView().pendingChoice).toMatchObject({
        kind: "targetSelection",
        legalTargetIds: [target],
      });
      expectSuccess(p.resolveEffect({ targets: [target] }));
      expect(op.getCardZone(target)).toBe(`trash:${PLAYER_TWO}`);
    });
    it.each(["friend", "high", "plain"] as const)("rejects the %s Unit", (invalid) => {
      const x = deploy();
      expectFailure(x.p.resolveEffect({ targets: [x[invalid]] }), "ILLEGAL_TARGET");
      expectSuccess(x.p.resolveEffect({ targets: [x.target] }));
    });
    it("does not destroy with a level four Pilot", () =>
      expect(deploy({ level: 4 }).p.getBoardView().pendingChoice).toBeUndefined());
    it("requires the Unit to have Neo Zeon", () =>
      expect(deploy({ trait: false }).p.getBoardView().pendingChoice).toBeUndefined());
    it("needs a paired Unit", () =>
      expect(deploy({ paired: false }).p.getBoardView().pendingChoice).toBeUndefined());
    it("can finish without an enemy target", () =>
      expect(deploy({ legal: false }).p.getBoardView().pendingChoice).toBeUndefined());
  });
});
