import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  expectSuccess,
} from "@tcg/gundam-engine";
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { gd06ChangWufei099 } from "./099-chang-wufei.ts";

/** @behavioral-proof complete */
describe("Chang Wufei (GD06-099)", () => {
  describePlayLimits(gd06ChangWufei099, 4, 1);
  describePilotBurst(gd06ChangWufei099);
  describe("【Attack】Choose 1 enemy Unit that is Lv.5 or higher. It gets AP-3 during this battle.", () => {
    it("chooses one enemy of at least level 5 and removes the penalty after damage", () => {
      const host = createMockUnit({ level: 5, hp: 8, ap: 2 });
      const game = GundamTestEngine.create(
        {
          hand: [gd06ChangWufei099],
          play: [host],
          resourceArea: [...activeResources(1), ...restedResources(3)],
        },
        {
          play: [4, 5, 6].map((level) => ({
            card: createMockUnit({ level, ap: 5, hp: 9 }),
            exhausted: level === 5,
          })),
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = op.getCardsInZone("battleArea");
      expectSuccess(p.assignPilot(gd06ChangWufei099, host));
      expectSuccess(p.enterBattle(host, ids[1]!));
      chooseSingleTarget(p, op, ids.slice(1), ids[1]!, [
        ids[0]!,
        p.getCardsInZone("battleArea")[0]!,
      ]);
      const stats = () => ids.map((id) => op.getVisibleCard(id)?.effectiveAp);
      expect(stats()).toEqual([5, 2, 5]);
      expectSuccess(op.passBlock());
      expectSuccess(op.passBattleAction());
      expectSuccess(p.passBattleAction());
      expect(p.getDamage(host)).toBe(2);
      expect(stats()).toEqual([5, 5, 5]);
    });
  });
});
