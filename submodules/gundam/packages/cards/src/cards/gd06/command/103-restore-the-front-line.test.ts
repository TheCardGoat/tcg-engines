import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { describePilotCommand } from "../../../test-helpers/printed-play-test-helpers.ts";
import { gd06RestoreTheFrontLine103 } from "./103-restore-the-front-line.ts";

/** @behavioral-proof complete */
describe("Restore the Front Line (GD06-103)", () => {
  describeCommandLimits(gd06RestoreTheFrontLine103, 3, 1, "main");
  describePilotCommand(gd06RestoreTheFrontLine103, "South Burning", 3, 1);
  describe("【Main】Choose 1 rested enemy Unit. Deal 1 damage to it.", () => {
    function setup(rested: boolean) {
      const host = createMockUnit({ hp: 4 });
      const game = GundamTestEngine.create(
        {
          play: [{ card: host, exhausted: true }],
          hand: [gd06RestoreTheFrontLine103],
          resourceArea: activeResources(3),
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
      expectSuccess(p.playCommand(gd06RestoreTheFrontLine103));
      chooseSingleTarget(p, op, ids.slice(0, 2), ids[i]!, [
        ids[2]!,
        p.getCardsInZone("battleArea")[0]!,
      ]);
      expect(ids.map((id) => op.getDamage(id))).toEqual(i === 0 ? [1, 0, 0] : [0, 1, 0]);
      expect(p.getDamage(host)).toBe(0);
    });
    it("requires a rested enemy to play the Command", () => {
      const { p, op, ids } = setup(false);
      expectFailure(p.playCommand(gd06RestoreTheFrontLine103), "NO_LEGAL_TARGETS");
      expect(p.getHand()).toHaveLength(1);
      expect(p.getCardsInZone("resourceArea").some((r) => p.isExhausted(r))).toBe(false);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(ids.every((id) => op.getDamage(id) === 0)).toBe(true);
    });
  });
});
