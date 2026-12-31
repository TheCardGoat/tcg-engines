import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { expectBaseBurstAndDeployAbilities } from "../../../test-helpers/base-behavior-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { st12Libra016 } from "./016-libra.ts";

/** @behavioral-proof complete */
describe("Libra (ST12-016)", () => {
  describePlayLimits(st12Libra016, 3, 1);

  describe("【Burst】Deploy this card. 【Deploy】Add 1 of your Shields to your hand.", () => {
    it("deploys by Burst and from the hand, adding exactly one Shield", () =>
      expectBaseBurstAndDeployAbilities(st12Libra016));
    it("may decline the Burst and keep the remaining Shield in place", () => {
      const attacker = createMockUnit();
      const game = GundamTestEngine.create(
        { play: [attacker] },
        { shieldArea: [st12Libra016, createMockUnit()] },
      );
      const p = game.asPlayer(PLAYER_TWO),
        op = game.asPlayer(PLAYER_ONE);
      expectSuccess(op.enterBattle(attacker, "direct"));
      expectSuccess(p.passBlock());
      expectSuccess(p.passBattleAction());
      expectSuccess(op.passBattleAction());
      const choice = p.getBoardView().pendingChoice;
      if (choice?.kind !== "optional") throw new Error("Missing Burst");
      expectSuccess(p.resolveEffect({ optionalAnswers: { [choice.directiveIndex]: false } }));
      expect(p.getCardZone(choice.sourceCardId)).toBe(`trash:${PLAYER_TWO}`);
      expect(p.getHand()).toHaveLength(0);
      expect(p.getBoardView().players[PLAYER_TWO]?.shieldCount).toBe(1);
    });
  });
  describe("【Activate･Main】Rest this Base：If a friendly Unit paired with a Pilot has destroyed an enemy Unit with battle damage this turn, choose 1 enemy Unit that is Lv.4 or lower. Deal 1 damage to it.", () => {
    function battle({ mutual = false, later = false } = {}) {
      const unit = createMockUnit({ ap: 3, hp: 4 }),
        pilot = createMockPilot({ apBonus: 0, hpBonus: 0, cost: 0, level: 0 });
      const target = createMockUnit({ ap: mutual ? 4 : 1, hp: 3 }),
        edge = createMockUnit({ level: 4, hp: 3 }),
        high = createMockUnit({ level: 5, hp: 3 });
      const game = GundamTestEngine.create(
        { baseSection: [st12Libra016], play: [unit], hand: [pilot], deck: 7 },
        { play: [{ card: target, exhausted: true }, edge, high], deck: 5 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      if (!later) expectSuccess(p.assignPilot(pilot, unit));
      const [enemy, legal, invalid] = op.getCardsInZone("battleArea");
      expectSuccess(p.enterBattle(unit, enemy!));
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      expect(op.getCardZone(enemy!)).toBe(`trash:${PLAYER_TWO}`);
      if (later) expectSuccess(p.assignPilot(pilot, unit));
      return { game, p, op, edge, high, unit, legal: legal!, invalid: invalid! };
    }
    it("rests the Base and deals one to a chosen Lv.4 Unit", () => {
      const { p, op, edge, high, legal } = battle();
      expectSuccess(p.activateAbility(st12Libra016, 0));
      expect(p.isExhausted(st12Libra016)).toBe(true);
      expectSuccess(p.resolveEffect({ targets: [legal] }));
      expect(op.getDamage(edge)).toBe(1);
      expect(op.getDamage(high)).toBe(0);
      expectFailure(p.activateAbility(st12Libra016, 0), "CARD_EXHAUSTED");
    });
    it("rejects a Lv.5 enemy and a friendly Unit", () => {
      const { p, op, edge, legal, invalid } = battle();
      expectSuccess(p.activateAbility(st12Libra016, 0));
      expectFailure(p.resolveEffect({ targets: [invalid] }), "ILLEGAL_TARGET");
      expectFailure(
        p.resolveEffect({ targets: [p.getCardsInZone("battleArea")[0]!] }),
        "ILLEGAL_TARGET",
      );
      expectSuccess(p.resolveEffect({ targets: [legal] }));
      expect(op.getDamage(edge)).toBe(1);
    });
    it("uses the pair at the time of mutual destruction (Q452)", () => {
      const { p, op, unit, edge, legal } = battle({ mutual: true });
      expect(p.getCardZone(unit)).toBe(`trash:${PLAYER_ONE}`);
      expectSuccess(p.activateAbility(st12Libra016, 0));
      expectSuccess(p.resolveEffect({ targets: [legal] }));
      expect(op.getDamage(edge)).toBe(1);
    });
    it("does not qualify a Unit paired after combat (Q453)", () => {
      const { p } = battle({ later: true });
      expectFailure(p.activateAbility(st12Libra016, 0), "CONDITIONS_NOT_MET");
      expect(p.isExhausted(st12Libra016)).toBe(false);
    });
    it("loses the permission before the next friendly turn", () => {
      const { p, game } = battle();
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      passTurnThroughPublicMoves(game, PLAYER_TWO);
      expectFailure(p.activateAbility(st12Libra016, 0), "CONDITIONS_NOT_MET");
      expect(p.isExhausted(st12Libra016)).toBe(false);
    });
  });
});
