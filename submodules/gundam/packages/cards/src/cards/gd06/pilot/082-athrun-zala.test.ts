import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  expectSuccess,
} from "@tcg/gundam-engine";
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { gd06AthrunZala082 } from "./082-athrun-zala.ts";

/** @behavioral-proof complete */
describe("Athrun Zala (GD06-082)", () => {
  describePlayLimits(gd06AthrunZala082, 5, 1);
  describePilotBurst(gd06AthrunZala082);
  describe("【When Paired】Choose 1 rested enemy Unit. Deal 1 damage to it.", () => {
    function setup(rested: boolean) {
      const host = createMockUnit({ hp: 4 });
      const game = GundamTestEngine.create(
        {
          play: [{ card: host, exhausted: true }],
          hand: [gd06AthrunZala082],
          resourceArea: activeResources(5),
        },
        {
          play: [
            { card: createMockUnit({ hp: 4 }), exhausted: rested },
            { card: createMockUnit({ hp: 4 }), exhausted: rested },
            createMockUnit({ hp: 4 }),
          ],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      return { p, op, host, ids: op.getCardsInZone("battleArea") };
    }
    it.each([0, 1])("deals 1 only to the chosen rested enemy (%i)", (i) => {
      const { p, op, host, ids } = setup(true);
      expectSuccess(p.assignPilot(gd06AthrunZala082, host));
      chooseSingleTarget(p, op, ids.slice(0, 2), ids[i]!, [
        ids[2]!,
        p.getCardsInZone("battleArea")[0]!,
      ]);
      expect(ids.map((id) => op.getDamage(id))).toEqual(i === 0 ? [1, 0, 0] : [0, 1, 0]);
      expect(p.getDamage(host)).toBe(0);
    });
    it("can pair without a rested enemy", () => {
      const { p, op, host, ids } = setup(false);
      expectSuccess(p.assignPilot(gd06AthrunZala082, host));
      expect(p.getPilotId(host)).toBeDefined();
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(ids.every((id) => op.getDamage(id) === 0)).toBe(true);
    });
  });
});
