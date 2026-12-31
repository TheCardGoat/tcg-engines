import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { describeBaseShield } from "../../../test-helpers/base-behavior-test-helpers.ts";
import { st11MadAngler016 } from "./016-mad-angler.ts";

/** @behavioral-proof complete */
describe("Mad Angler (ST11-016)", () => {
  describePlayLimits(st11MadAngler016, 3, 1);
  describeBaseShield(st11MadAngler016);
  describe("【Deploy】Add 1 of your Shields to your hand. Then, if 4 or more enemy Units are in play, choose 1 rested enemy Unit. Deal 2 damage to it.", () => {
    it.each([3, 4, 5])(
      "takes a Shield before counting %i enemies and deals 2 only to a chosen rested enemy",
      (count) => {
        const unit = () => createMockUnit({ hp: 4 });
        const game = GundamTestEngine.create(
          {
            hand: [st11MadAngler016],
            resourceArea: activeResources(3),
            play: [{ card: unit(), exhausted: true }],
            shieldArea: [unit(), unit()],
          },
          { play: Array.from({ length: count }, (_, i) => ({ card: unit(), exhausted: i < 2 })) },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = op.getCardsInZone("battleArea");
        expectSuccess(p.deployBase(st11MadAngler016));
        expect(p.getHand()).toHaveLength(1);
        expect(p.shieldCount()).toBe(1);
        if (count >= 4)
          chooseSingleTarget(p, op, ids.slice(0, 2), ids[0]!, [
            ids[2]!,
            p.getCardsInZone("battleArea")[0]!,
          ]);
        else expect(p.getBoardView().pendingChoice).toBeFalsy();
        expect(ids.map((id) => op.getDamage(id))).toEqual(
          ids.map((_, i) => (count >= 4 && i === 0 ? 2 : 0)),
        );
      },
    );
  });
});
