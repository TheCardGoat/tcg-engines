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
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06SteroSMahiroo026 } from "./026-stero-s-mahiroo.ts";

/** @behavioral-proof complete */
describe("Stero's Mahiroo (GD06-026)", () => {
  describePlayLimits(gd06SteroSMahiroo026, 4, 3);
  describe("【Attack】If you have 3 or more other (Ghingnham Fleet)/(Long-Range Weapon) Units in play, choose 1 of your Units. It gets AP+1 and<Repair 2> during this turn. (At the end of your turn, this Unit recovers the specified number of HP.)", () => {
    it.each([2, 3, 4])(
      "counts %i other Units and grants both bonuses to the same chosen Unit",
      (count) => {
        const group = [
          ["ghingnham fleet", "long-range weapon"],
          ["long-range weapon"],
          ["ghingnham fleet"],
          ["long-range weapon"],
        ];
        const game = GundamTestEngine.create(
          {
            play: [
              gd06SteroSMahiroo026,
              ...group.slice(0, count).map((traits) => createMockUnit({ traits })),
              { card: createMockUnit({ traits: ["zeon"], ap: 2, hp: 5 }), damage: 3 },
            ],
            deck: 5,
          },
          {
            baseSection: [createMockBase({ hp: 8 })],
            play: [createMockUnit({ traits: ["ghingnham fleet"] })],
            deck: 5,
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = p.getCardsInZone("battleArea"),
          chosen = ids.at(-1)!;
        expectSuccess(p.enterBattle(gd06SteroSMahiroo026, "direct"));
        if (count >= 3)
          chooseSingleTarget(p, op, ids, chosen, [op.getCardsInZone("battleArea")[0]!]);
        expect(p.getBoardView().pendingChoice).toBeFalsy();
        expect(p.getVisibleCard(chosen)?.effectiveAp).toBe(count >= 3 ? 3 : 2);
        expect(p.getVisibleCard(chosen)?.keywords.includes("Repair")).toBe(count >= 3);
        expect(p.getVisibleCard(gd06SteroSMahiroo026)?.effectiveAp).toBe(3);
        expect(p.getVisibleCard(gd06SteroSMahiroo026)?.keywords).not.toContain("Repair");
        expectSuccess(op.passBlock());
        expectSuccess(op.passBattleAction());
        expectSuccess(p.passBattleAction());
        passTurnThroughPublicMoves(game, PLAYER_ONE);
        expect(p.getDamage(chosen)).toBe(count >= 3 ? 1 : 3);
        expect(p.getVisibleCard(chosen)?.effectiveAp).toBe(2);
        expect(p.getVisibleCard(chosen)?.keywords).not.toContain("Repair");
      },
    );
  });
});
