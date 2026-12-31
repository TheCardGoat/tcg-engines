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
import { gd06HyakuShiki046 } from "./046-hyaku-shiki.ts";

/** @behavioral-proof complete */
describe("Hyaku-Shiki (GD06-046)", () => {
  describePlayLimits(gd06HyakuShiki046, 4, 3);
  describe("【Attack】Choose 1 of your other (Gundam Team) Units. It gets AP+2 during this turn.", () => {
    it("chooses one other Gundam Team Unit and keeps the bonus until the turn ends", () => {
      const team = () => createMockUnit({ traits: ["gundam team"], ap: 2 });
      const game = GundamTestEngine.create(
        {
          play: [gd06HyakuShiki046, team(), team(), createMockUnit({ traits: ["aeug"] })],
          deck: 6,
        },
        { baseSection: [createMockBase({ hp: 8 })], play: [team()], deck: 6 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = p.getCardsInZone("battleArea");
      expectSuccess(p.enterBattle(gd06HyakuShiki046, "direct"));
      chooseSingleTarget(p, op, ids.slice(1, 3), ids[2]!, [
        ids[0]!,
        ids[3]!,
        op.getCardsInZone("battleArea")[0]!,
      ]);
      const stats = () => ids.map((id) => p.getVisibleCard(id)?.effectiveAp);
      expect(stats()).toEqual([4, 2, 4, 2]);
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      expect(stats()).toEqual([4, 2, 4, 2]);
      passTurnThroughPublicMoves(game, PLAYER_ONE);
      expect(stats()).toEqual([4, 2, 2, 2]);
    });
  });
});
