import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockCommand,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { describeCommandBurst } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { gd06FamilialLove110 } from "./110-familial-love.ts";

/** @behavioral-proof complete */
describe("Familial Love (GD06-110)", () => {
  describeCommandLimits(gd06FamilialLove110, 2, 1, "action");
  describeCommandBurst(gd06FamilialLove110);
  describe("【Action】Choose 1 of your Units. It gets AP+2 during this battle. Then, if you have 3 or less cards in your hand, draw 1.", () => {
    it.each([0, 2, 3, 4])(
      "counts %i remaining cards after activation and grants AP for this battle only",
      (cards) => {
        const game = GundamTestEngine.create(
          {
            hand: [
              gd06FamilialLove110,
              ...Array.from({ length: cards }, () => createMockCommand()),
            ],
            resourceArea: [...activeResources(1), ...restedResources(1)],
            deck: 5,
            play: [createMockUnit({ ap: 2, hp: 9 }), createMockUnit({ ap: 2 })],
          },
          { play: [{ card: createMockUnit({ hp: 8, ap: 1 }), exhausted: true }] },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = p.getCardsInZone("battleArea"),
          enemy = op.getCardsInZone("battleArea")[0]!;
        expectSuccess(p.enterBattle(ids[0]!, enemy));
        expectSuccess(op.passBlock());
        expectSuccess(op.passBattleAction());
        expectSuccess(p.playCommand(gd06FamilialLove110));
        chooseSingleTarget(p, op, ids, ids[0]!, [enemy]);
        const stats = () => ids.map((id) => p.getVisibleCard(id)?.effectiveAp);
        expect(stats()).toEqual([4, 2]);
        expect(p.getHand()).toHaveLength(cards + (cards <= 3 ? 1 : 0));
        expectSuccess(op.passBattleAction());
        expectSuccess(p.passBattleAction());
        expect(op.getDamage(enemy)).toBe(4);
        expect(stats()).toEqual([2, 2]);
      },
    );
  });
});
