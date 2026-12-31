import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  createMockBase,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { restUnitsByAttackingDirectly } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06PoweredGm008 } from "./008-powered-gm.ts";

/** @behavioral-proof complete */
describe("Powered GM (GD06-008)", () => {
  describePlayLimits(gd06PoweredGm008, 3, 2);
  describe("【Attack】If a friendly (Earth Federation) Base is in play, this Unit gets AP+2 during this turn.", () => {
    it.each(["earth federation", "zeon", "none"])(
      "checks its own Base (%s) and modifies only the attacker",
      (base) => {
        const game = GundamTestEngine.create(
          {
            play: [gd06PoweredGm008, createMockUnit({ traits: ["earth federation"], ap: 3 })],
            deck: 5,
            baseSection: base === "none" ? [] : [createMockBase({ traits: [base] })],
          },
          {
            deck: 5,
            baseSection: [createMockBase({ traits: ["earth federation"], hp: 8 })],
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const stats = () =>
          p.getCardsInZone("battleArea").map((id) => p.getVisibleCard(id)?.effectiveAp);
        expect(stats()).toEqual([2, 3]);
        restUnitsByAttackingDirectly(game, PLAYER_ONE, [p.getCardsInZone("battleArea")[0]!]);
        const attack = base === "earth federation" ? 4 : 2;
        expect(stats()).toEqual([attack, 3]);
        expect(op.getDamage(op.getCardsInZone("baseSection")[0]!)).toBe(attack);
        passTurnThroughPublicMoves(game, PLAYER_ONE);
        expect(stats()).toEqual([2, 3]);
      },
    );
  });
});
