import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  createMockBase,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { gd06GundamVidar036 } from "./036-gundam-vidar.ts";

/** @behavioral-proof complete */
describe("Gundam Vidar (GD06-036)", () => {
  describePlayLimits(gd06GundamVidar036, 4, 2);
  describe("【When Linked】Choose 1 enemy Unit. Deal 1 damage to it.", () => {
    function pair(link: boolean) {
      const pilot = createMockPilot({
        name: link ? "Gaelio Bauduin" : "Other Pilot",
        level: 0,
        cost: 0,
      });
      const game = GundamTestEngine.create(
        {
          play: [gd06GundamVidar036, createMockUnit()],
          hand: [pilot],
        },
        {
          play: [createMockUnit({ hp: 4 }), { card: createMockUnit({ hp: 5 }), exhausted: true }],
          baseSection: [createMockBase()],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.assignPilot(pilot, gd06GundamVidar036));
      return { p, op, ids: op.getCardsInZone("battleArea") };
    }
    it.each([0, 1])("damages the chosen active or rested enemy (%i) after linking", (i) => {
      const { p, op, ids } = pair(true);
      chooseSingleTarget(p, op, ids, ids[i]!, [
        ...p.getCardsInZone("battleArea"),
        op.getCardsInZone("baseSection")[0]!,
      ]);
      expect(ids.map((id) => op.getDamage(id))).toEqual(i === 0 ? [1, 0] : [0, 1]);
    });
    it("does not damage on an unlinked pairing", () => {
      const { p, op, ids } = pair(false);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(ids.map((id) => op.getDamage(id))).toEqual([0, 0]);
    });
  });
});
