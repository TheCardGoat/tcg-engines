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
import { passTurnThroughPublicMoves } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { describeBaseShield } from "../../../test-helpers/base-behavior-test-helpers.ts";
import { gd06Aspite124 } from "./124-aspite.ts";

/** @behavioral-proof complete */
describe("Aspite (GD06-124)", () => {
  describePlayLimits(gd06Aspite124, 3, 1);
  describeBaseShield(gd06Aspite124);
  describe("【Activate･Main】Rest this Base：If you have 3 or more (Ghingnham Fleet)/(Long-Range Weapon) Units in play, all your (Ghingnham Fleet) Units get AP+1 during this turn.", () => {
    it.each([true, false])(
      "counts each matching Unit once and checks for three before boosting only the fleet (third=%s)",
      (third) => {
        const fleet = "ghingnham fleet",
          weapon = "long-range weapon";
        const unit = (traits: string[]) => createMockUnit({ ap: 2, traits });
        const game = GundamTestEngine.create(
          {
            baseSection: [gd06Aspite124],
            play: [unit([fleet, weapon]), unit([weapon]), unit(third ? [fleet] : []), unit([])],
            deck: 5,
          },
          { play: [unit([fleet])], deck: 5 },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const stats = () =>
          p.getCardsInZone("battleArea").map((id) => p.getVisibleCard(id)?.effectiveAp);
        expectSuccess(p.activateAbility(gd06Aspite124, 0));
        expect(p.isExhausted(gd06Aspite124)).toBe(true);
        expectFailure(p.activateAbility(gd06Aspite124, 0), "CARD_EXHAUSTED");
        expect(stats()).toEqual(third ? [3, 2, 3, 2] : [2, 2, 2, 2]);
        expect(op.getVisibleCard(op.getCardsInZone("battleArea")[0]!)?.effectiveAp).toBe(2);
        passTurnThroughPublicMoves(game, PLAYER_ONE);
        expect(stats()).toEqual([2, 2, 2, 2]);
      },
    );
  });
});
