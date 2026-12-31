import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockBase,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import {
  chooseSingleTarget,
  answerOptional,
} from "../../../test-helpers/target-choice-test-helpers.ts";
import { gd06Xamel056 } from "./056-xamel.ts";

/** @behavioral-proof complete */
describe("Xamel (GD06-056)", () => {
  describePlayLimits(gd06Xamel056, 4, 3);
  describe("【Attack】You may pay ②. If you do, choose 1 enemy Unit that is Lv.2 or lower. Destroy it.", () => {
    it.each([
      [true, 2],
      [true, 3],
      [false, 2],
      [false, 1],
    ] as const)(
      "optional payment (accept %s, %i active Resources) only destroys one enemy at Lv.2 or lower",
      (accept, active) => {
        const game = GundamTestEngine.create(
          {
            play: [gd06Xamel056, createMockUnit({ level: 1 })],
            resourceArea: [...activeResources(active), ...restedResources(2)],
          },
          {
            play: [1, 2, 3].map((level) => createMockUnit({ level })),
            baseSection: [createMockBase({ level: 1, hp: 7 })],
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = op.getCardsInZone("battleArea");
        const ready = () =>
          p.getCardsInZone("resourceArea").filter((id) => !p.isExhausted(id)).length;
        expectSuccess(p.enterBattle(gd06Xamel056, "direct"));
        expect(ready()).toBe(active);
        if (active >= 2) answerOptional(p, accept);
        if (accept)
          chooseSingleTarget(p, op, ids.slice(0, 2), ids[1]!, [
            ids[2]!,
            p.getCardsInZone("battleArea")[1]!,
            op.getCardsInZone("baseSection")[0]!,
          ]);
        expect(ready()).toBe(active - (accept ? 2 : 0));
        expect(p.getBoardView().pendingChoice).toBeFalsy();
        expect(op.getCardsInZone("battleArea")).toEqual(accept ? [ids[0], ids[2]] : ids);
        expect(op.getCardsInZone("trash")).toEqual(accept ? [ids[1]] : []);
      },
    );
  });
});
