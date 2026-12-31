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

import { gd06GodOfWarGhingnham109 } from "./109-god-of-war-ghingnham.ts";

/** @behavioral-proof complete */
describe("God of War Ghingnham (GD06-109)", () => {
  describeCommandLimits(gd06GodOfWarGhingnham109, 4, 1, "main");
  describe("【Main】Deploy 1 rested [Turn X (Arms)]((Ghingnham Fleet) (Long-Range Weapon)･AP2･HP3) Unit token or 1 rested [Turn X (Legs)]((Ghingnham Fleet) (Long-Range Weapon)･AP3･HP2) Unit token.", () => {
    function queue() {
      const blocker = createMockUnit({ ap: 0, hp: 3, keywordEffects: [{ keyword: "Blocker" }] });
      const base = createMockBase({ hp: 5 });
      const game = GundamTestEngine.create(
        {
          hand: [gd06GodOfWarGhingnham109],
          resourceArea: [...activeResources(1), ...restedResources(3)],
          deck: 5,
        },
        { baseSection: [base], play: [blocker], deck: 5 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.playCommand(gd06GodOfWarGhingnham109));
      expect(p.getBoardView().pendingChoice).toMatchObject({
        kind: "chooseOne",
        controllerId: PLAYER_ONE,
        options: [
          { index: 0, label: "Turn X (Arms)" },
          { index: 1, label: "Turn X (Legs)" },
        ],
      });
      expect(p.getCardsInZone("battleArea")).toHaveLength(0);
      function choose(index: number) {
        expectSuccess(p.resolveEffect({ chooseOneAnswers: { 0: index } }));
        expect(p.getBoardView().pendingChoice).toBeUndefined();
        expect(p.getCardZone(gd06GodOfWarGhingnham109)).toBe(`trash:${PLAYER_ONE}`);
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
      ["Turn X (Arms)", "T-031", 2, 3],
      ["Turn X (Legs)", "T-032", 3, 2],
    ] as const)("deploys just %s with printed stats", (name, cardNumber, ap, hp) => {
      const { p, op, choose } = queue();
      const id = choose(name === "Turn X (Arms)" ? 0 : 1);
      expect(p.getVisibleDefinition(id)).toMatchObject({ name, cardNumber, level: 0, cost: 0 });
      expect(op.getVisibleCard(id)).toMatchObject({
        ownerId: PLAYER_ONE,
        exhausted: true,
        effectiveAp: ap,
        effectiveHp: hp,
      });
      expectFailure(p.enterBattle(id, "direct"), "CANNOT_ATTACK");
    });

    it("puts the chosen token in reach of an enemy attack before its owner's next turn", () => {
      const { game, p, op, choose, blocker } = queue();
      const legs = choose(1);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      expect(p.isExhausted(legs)).toBe(true);
      expectSuccess(op.enterBattle(blocker, legs));
    });
  });
});
