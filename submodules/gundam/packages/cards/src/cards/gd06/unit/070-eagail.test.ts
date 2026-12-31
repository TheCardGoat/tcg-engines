import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockPilot,
  createMockBase,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06Eagail070 } from "./070-eagail.ts";

/** @behavioral-proof complete */
describe("Eagail (GD06-070)", () => {
  describePlayLimits(gd06Eagail070, 6, 5);

  describe("【Deploy】Deploy 1 [Gozzo]((Dianna Counter)･AP0･HP3･<Blocker>) Unit token.", () => {
    it("deploys one active AP zero HP three Blocker alongside the source", () => {
      const game = GundamTestEngine.create(
        {
          hand: [gd06Eagail070],
          resourceArea: [...activeResources(5), ...restedResources(1)],
          deck: 5,
        },
        { deck: 5, play: [createMockUnit()] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.deployUnit(gd06Eagail070));
      expect(p.getCardZone(gd06Eagail070)).toBe(`battleArea:${PLAYER_ONE}`);
      expect(p.getCardsInZone("battleArea")).toHaveLength(2);
      const id = p.getCardsInZone("battleArea")[1]!;
      expect(p.getVisibleDefinition(id)).toMatchObject({ cardNumber: "T-030", name: "Gozzo" });
      expect(p.getVisibleCard(id)).toMatchObject({
        effectiveAp: 0,
        effectiveHp: 3,
        keywords: ["Blocker"],
        exhausted: false,
      });
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      expectSuccess(op.enterBattle(op.getCardsInZone("battleArea")[0]!, "direct"));
      expectSuccess(p.declareBlock(id));
    });
  });
  describe("【Attack】If you have paid a total of ③ or more for your Units' effects this turn, choose 1 enemy Unit. It gets AP-5 during this battle.", () => {
    function paid(amount: number) {
      return createMockUnit({
        effects: [
          {
            type: "activated",
            activation: { timing: ["activate:main"] },
            cost: { payResources: amount },
            directives: [{ action: { action: "draw", count: 1 } }],
            sourceText: "Pay Resources to draw one.",
          },
        ],
      });
    }
    function attack(costs: number[], { newTurn = false, noEnemy = false } = {}) {
      const ally = costs.map(paid),
        defender = createMockUnit({ ap: 7, hp: 8 }),
        other = createMockUnit({ ap: 6, hp: 8 });
      const engine = GundamTestEngine.create(
        { play: [gd06Eagail070, ...ally], resourceArea: activeResources(8), deck: 12 },
        { play: noEnemy ? [] : [{ card: defender, exhausted: true }, other], deck: 6 },
      );
      const p = engine.asPlayer(PLAYER_ONE),
        op = engine.asPlayer(PLAYER_TWO);
      for (const a of ally) expectSuccess(p.activateAbility(a, 0));
      expect(p.getCardsInZone("resourceArea").filter((id) => p.isExhausted(id))).toHaveLength(
        costs.reduce((x, y) => x + y, 0),
      );
      if (newTurn) {
        passTurnThroughPublicMoves(engine, PLAYER_ONE);
        passTurnThroughPublicMoves(engine, PLAYER_TWO);
      }
      const [first, second] = op.getCardsInZone("battleArea");
      expectSuccess(p.enterBattle(gd06Eagail070, newTurn || noEnemy ? "direct" : first!));
      return { p, op, first: first!, second: second!, defender, other };
    }
    it("combines multiple payments to hit three and restores AP after the battle", () => {
      const { p, op, first, defender, other } = attack([1, 2]);
      expect(p.getBoardView().pendingChoice?.kind).toBe("targetSelection");
      expectSuccess(p.resolveEffect({ targets: [first] }));
      expect(op.getVisibleCard(defender)?.effectiveAp).toBe(2);
      expect(op.getVisibleCard(other)?.effectiveAp).toBe(6);
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      expect(p.getDamage(gd06Eagail070)).toBe(2);
      expect(op.getVisibleCard(defender)?.effectiveAp).toBe(7);
    });
    it("permits another enemy after one payment above the threshold", () => {
      const { p, op, second, other } = attack([4]);
      expectSuccess(p.resolveEffect({ targets: [second] }));
      expect(op.getVisibleCard(other)?.effectiveAp).toBe(1);
    });
    it("excludes friendly Units", () => {
      const { p, first } = attack([3]);
      expectFailure(
        p.resolveEffect({ targets: [p.getCardsInZone("battleArea")[0]!] }),
        "ILLEGAL_TARGET",
      );
      expectSuccess(p.resolveEffect({ targets: [first] }));
    });
    it("counts a Pilot's paid effect gained by a paired Unit under rule 3-3-9-2", () => {
      const pilot = createMockPilot({ cost: 0, level: 0, effects: paid(3).effects });
      const game = GundamTestEngine.create(
        {
          play: [gd06Eagail070],
          hand: [pilot],
          resourceArea: activeResources(3),
          deck: 4,
        },
        { play: [createMockUnit()] },
      );
      const p = game.asPlayer(PLAYER_ONE);
      const id = p.getHand()[0]!;
      expectSuccess(p.assignPilot(pilot, gd06Eagail070));
      expectSuccess(p.activateAbility(id, 0));
      expectSuccess(p.enterBattle(gd06Eagail070, "direct"));
      expect(p.getBoardView().pendingChoice?.kind).toBe("targetSelection");
    });
    it("counts Resources paid while a Unit effect resolves", () => {
      const payer = createMockUnit({
        effects: [
          {
            type: "activated",
            activation: { timing: ["activate:main"] },
            directives: [{ action: { action: "payResources", count: 3 } }],
            sourceText: "Pay three.",
          },
        ],
      });
      const game = GundamTestEngine.create(
        {
          play: [gd06Eagail070, payer],
          resourceArea: activeResources(3),
          deck: 4,
        },
        { play: [createMockUnit()] },
      );
      const p = game.asPlayer(PLAYER_ONE);
      expectSuccess(p.activateAbility(payer, 0));
      expect(p.getCardsInZone("resourceArea").every((id) => p.isExhausted(id))).toBe(true);
      expectSuccess(p.enterBattle(gd06Eagail070, "direct"));
      expect(p.getBoardView().pendingChoice?.kind).toBe("targetSelection");
    });
    it("excludes a Base's effect costs and the cost of deploying a Unit", () => {
      const base = createMockBase({ effects: paid(3).effects }),
        ally = createMockUnit({ cost: 3, level: 0 });
      const game = GundamTestEngine.create(
        {
          play: [gd06Eagail070],
          baseSection: [base],
          hand: [ally],
          resourceArea: activeResources(6),
          deck: 4,
        },
        { play: [createMockUnit()] },
      );
      const p = game.asPlayer(PLAYER_ONE);
      expectSuccess(p.activateAbility(base, 0));
      expectSuccess(p.deployUnit(ally));
      expect(p.getCardsInZone("resourceArea").every((id) => p.isExhausted(id))).toBe(true);
      expectSuccess(p.enterBattle(gd06Eagail070, "direct"));
      expect(p.getBoardView().pendingChoice).toBeUndefined();
    });
    it("needs at least three Resources paid", () =>
      expect(attack([2]).p.getBoardView().pendingChoice).toBeUndefined());
    it("forgets previous-turn payments", () =>
      expect(attack([3], { newTurn: true }).p.getBoardView().pendingChoice).toBeUndefined());
    it("skips the choice without an enemy Unit", () =>
      expect(attack([3], { noEnemy: true }).p.getBoardView().pendingChoice).toBeUndefined());
  });
});
