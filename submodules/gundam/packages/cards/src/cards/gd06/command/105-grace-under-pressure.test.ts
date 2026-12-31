import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockBase,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";

import { gd06GraceUnderPressure105 } from "./105-grace-under-pressure.ts";

/** @behavioral-proof complete */
describe("Grace Under Pressure (GD06-105)", () => {
  describeCommandLimits(gd06GraceUnderPressure105, 5, 3, "main");
  describe("【Main】Deploy 1 [Gundam Calibarn]((Academy)･AP5･HP3･<High-Maneuver>) Unit token or 1 [Gundam Aerial Rebuild]((Quiet Zero)･AP3･HP5･<Breach 3>) Unit token.", () => {
    function queue() {
      const blocker = createMockUnit({ ap: 0, hp: 3, keywordEffects: [{ keyword: "Blocker" }] });
      const base = createMockBase({ hp: 5 });
      const game = GundamTestEngine.create(
        {
          hand: [gd06GraceUnderPressure105],
          resourceArea: [...activeResources(3), ...restedResources(2)],
          deck: 5,
        },
        { baseSection: [base], play: [blocker], deck: 5 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.playCommand(gd06GraceUnderPressure105));
      expect(p.getBoardView().pendingChoice).toMatchObject({
        kind: "chooseOne",
        controllerId: PLAYER_ONE,
        options: [
          { index: 0, label: "Gundam Calibarn" },
          { index: 1, label: "Gundam Aerial Rebuild" },
        ],
      });
      expect(p.getCardsInZone("battleArea")).toHaveLength(0);
      function choose(index: number) {
        expectSuccess(p.resolveEffect({ chooseOneAnswers: { 0: index } }));
        expect(p.getBoardView().pendingChoice).toBeUndefined();
        expect(p.getCardZone(gd06GraceUnderPressure105)).toBe(`trash:${PLAYER_ONE}`);
        const units = p.getCardsInZone("battleArea");
        expect(units).toHaveLength(1);
        return units[0]!;
      }
      return { game, p, op, base, blocker, choose };
    }
    it("requires the player to choose an option", () => {
      const { p, choose } = queue();
      expectFailure(p.resolveEffect({}), "MISSING_CHOOSE_ONE_ANSWER");
      choose(0);
    });
    it("rejects a third option and keeps the original choice open", () => {
      const { p, choose } = queue();
      expectFailure(p.resolveEffect({ chooseOneAnswers: { 0: 2 } }), "INVALID_CHOOSE_ONE_OPTION");
      choose(1);
    });
    it("rejects a choice by the opponent", () => {
      const { op, choose } = queue();
      expectFailure(op.resolveEffect({ chooseOneAnswers: { 0: 1 } }), "NOT_ACTIVE_PLAYER");
      choose(0);
    });
    it.each([
      ["Gundam Calibarn", "T-035", 5, 3],
      ["Gundam Aerial Rebuild", "T-036", 3, 5],
    ] as const)("deploys just %s with printed stats", (name, cardNumber, ap, hp) => {
      const { p, op, choose } = queue();
      const id = choose(name === "Gundam Calibarn" ? 0 : 1);
      expect(p.getVisibleDefinition(id)).toMatchObject({ name, cardNumber, level: 0, cost: 0 });
      expect(op.getVisibleCard(id)).toMatchObject({
        ownerId: PLAYER_ONE,
        exhausted: false,
        effectiveAp: ap,
        effectiveHp: hp,
      });
      expectFailure(p.enterBattle(id, "direct"), "CANNOT_ATTACK");
    });

    it("Calibarn cannot be blocked on its next turn", () => {
      const { game, p, op, choose, blocker } = queue();
      const id = choose(0);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      passTurnThroughPublicMoves(game, PLAYER_TWO);
      expectSuccess(p.enterBattle(id, "direct"));
      expectFailure(op.declareBlock(blocker), "CANNOT_BLOCK_HIGH_MANEUVER");
      expect(op.isExhausted(blocker)).toBe(false);
    });
    it("Aerial Rebuild deals Breach 3 when destroying a Blocker", () => {
      const { game, p, op, choose, blocker, base } = queue();
      const id = choose(1);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      passTurnThroughPublicMoves(game, PLAYER_TWO);
      expectSuccess(p.enterBattle(id, "direct"));
      expectSuccess(op.declareBlock(blocker));
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      expect(op.getCardZone(blocker)).toBe(`trash:${PLAYER_TWO}`);
      expect(op.getDamage(base)).toBe(3);
    });
  });
});
