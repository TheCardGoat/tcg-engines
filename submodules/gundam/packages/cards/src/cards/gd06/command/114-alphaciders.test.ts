import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { resolveUnitBattle } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06Alphaciders114 } from "./114-alphaciders.ts";

/** @behavioral-proof complete */
describe("Alphaciders (GD06-114)", () => {
  describeCommandLimits(gd06Alphaciders114, 4, 1, "action");
  describe("【Action】When playing this card, choose 1 of the following effects and activate it:", () => {
    function prepare({ friend = true, enemy = true } = {}) {
      const unit = createMockUnit({ ap: 2, hp: 7, traits: friend ? ["alphacide"] : ["academy"] });
      const foe = createMockUnit({ ap: 4, hp: 8, level: 3, traits: ["alphacide"] });
      const game = GundamTestEngine.create(
        {
          hand: [gd06Alphaciders114],
          play: [unit, createMockUnit({ level: 1, traits: ["academy"] })],
          resourceArea: activeResources(4),
          deck: 4,
        },
        {
          play: [{ card: foe, exhausted: true }, ...(enemy ? [createMockUnit({ level: 2 })] : [])],
          deck: 4,
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = p.getCardsInZone("battleArea"),
        targets = op.getCardsInZone("battleArea");
      expectSuccess(p.enterBattle(ids[0]!, targets[0]!));
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      return { game, p, op, ids, targets };
    }
    function choose(index: 0 | 1) {
      const x = prepare();
      const { p, op } = x;
      expectSuccess(p.playCommand(gd06Alphaciders114));
      expect(p.getBoardView().pendingChoice).toMatchObject({
        kind: "chooseOne",
        options: [{ index: 0 }, { index: 1 }],
      });
      expectFailure(op.resolveEffect({ chooseOneAnswers: { 0: index } }));
      expectFailure(p.resolveEffect({ chooseOneAnswers: { 0: 2 } }));
      expectSuccess(p.resolveEffect({ chooseOneAnswers: { 0: index } }));
      return x;
    }
    it.each([
      { friend: false, expected: 1 },
      { enemy: false, expected: 0 },
    ])("offers only the legal branch (%o)", (input) => {
      const { p } = prepare(input);
      expectSuccess(p.playCommand(gd06Alphaciders114));
      expect(p.getBoardView().pendingChoice).toMatchObject({
        kind: "chooseOne",
        options: [{ index: input.expected }],
      });
    });
    it("cannot spend resources if neither mode is legal", () => {
      const { p } = prepare({ friend: false, enemy: false });
      expectFailure(p.playCommand(gd06Alphaciders114), "NO_LEGAL_TARGETS");
      expect(p.getHand()).toHaveLength(1);
    });
    describe("■Choose 1 friendly (Alphacide) Unit. During this battle, when it receives enemy battle damage, reduce it by 3.", () => {
      it("reduces this battle by 3 for a friendly Alphacide only and expires", () => {
        const { game, p, op, ids, targets } = choose(0);
        chooseSingleTarget(p, op, [ids[0]!], ids[0]!, [ids[1]!, targets[0]!]);
        expectSuccess(op.passBattleAction());
        expectSuccess(p.passBattleAction());
        expect(p.getDamage(ids[0]!)).toBe(1);
        expect(op.getCardsInZone("battleArea")).toEqual(targets);
        passTurnThroughPublicMoves(game, PLAYER_ONE);
        resolveUnitBattle(game, PLAYER_TWO, targets[0]!, ids[0]!);
        expect(p.getDamage(ids[0]!)).toBe(5);
      });
    });
    describe("■Choose 1 enemy Unit that is Lv.2 or lower. Destroy it.", () => {
      it("destroys the level two enemy, never an ally or level three, and gives no protection", () => {
        const { p, op, ids, targets } = choose(1);
        chooseSingleTarget(p, op, [targets[1]!], targets[1]!, [targets[0]!, ids[1]!]);
        expect(op.getCardZone(targets[1]!)).toBe(`trash:${PLAYER_TWO}`);
        expectSuccess(op.passBattleAction());
        expectSuccess(p.passBattleAction());
        expect(p.getDamage(ids[0]!)).toBe(4);
      });
    });
  });
});
