import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { gd06HelmwigeReincar048 } from "./048-helmwige-reincar.ts";

/** @behavioral-proof complete */
describe("Helmwige Reincar (GD06-048)", () => {
  describePlayLimits(gd06HelmwigeReincar048, 3, 2);
  describe("【Deploy】Choose 1 enemy Unit that is Lv.2 or lower. Deal 1 damage to it. If there are 4 or more (Gjallarhorn) cards in your trash, choose 1 enemy Unit instead.", () => {
    function deploy(count: number) {
      const game = GundamTestEngine.create(
        {
          hand: [gd06HelmwigeReincar048],
          resourceArea: [...activeResources(2), ...restedResources(1)],
          play: [createMockUnit({ level: 1 })],
          trash: [
            ...Array.from({ length: count }, (_, i) =>
              i === 0
                ? createMockPilot({ traits: ["gjallarhorn"] })
                : createMockUnit({ traits: ["gjallarhorn"] }),
            ),
            createMockUnit({ traits: ["tekkadan"] }),
          ],
        },
        {
          play: [2, 3, 7].map((level) => createMockUnit({ level, hp: 3 })),
          trash: [createMockUnit({ traits: ["gjallarhorn"] })],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.deployUnit(gd06HelmwigeReincar048));
      return {
        p,
        op,
        ids: op.getCardsInZone("battleArea"),
        own: p.getCardsInZone("battleArea")[0]!,
      };
    }
    it("at three matching cards applies the Lv.2 cap and ignores opposing trash", () => {
      const { p, op, ids, own } = deploy(3);
      chooseSingleTarget(p, op, ids.slice(0, 1), ids[0]!, [own, ...ids.slice(1)]);
      expect(ids.map((id) => op.getDamage(id))).toEqual([1, 0, 0]);
    });
    it.each([4, 5])(
      "at %i Gjallarhorn cards, including a Pilot, replaces the cap without a second hit",
      (count) => {
        const { p, op, ids, own } = deploy(count);
        chooseSingleTarget(p, op, ids, ids[2]!, [own]);
        expect(ids.map((id) => op.getDamage(id))).toEqual([0, 0, 1]);
        expect(p.getBoardView().pendingChoice).toBeUndefined();
      },
    );
  });
});
