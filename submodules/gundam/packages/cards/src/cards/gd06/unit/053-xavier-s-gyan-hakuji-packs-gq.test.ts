import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockResource,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { resolveUnitBattle } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { expectBlockerAbility } from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { gd06XavierSGyanHakujiPacksGq053 } from "./053-xavier-s-gyan-hakuji-packs-gq.ts";

/** @behavioral-proof complete */
describe("Xavier's Gyan Hakuji-Packs (GQ) (GD06-053)", () => {
  describePlayLimits(gd06XavierSGyanHakujiPacksGq053, 5, 3);
  describe("<Blocker> (Rest this Unit to change the attack target to it.)", () => {
    it("can block", () => expectBlockerAbility(gd06XavierSGyanHakujiPacksGq053));
  });
  describe("【Destroyed】Choose 1 of your Resources. Set it as active.", () => {
    it.each([0, 1, 2])("Q520–521 allows ready, rested and EX Resources (index %i)", (index) => {
      const game = GundamTestEngine.create(
        {
          play: [createMockUnit({ ap: 5, hp: 7 })],
          resourceArea: restedResources(1),
        },
        {
          play: [{ card: gd06XavierSGyanHakujiPacksGq053, exhausted: true }],
          resourceArea: [
            ...activeResources(1),
            ...restedResources(1),
            { card: createMockResource({ name: "EX Resource" }), isToken: true },
          ],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const id = op.getCardsInZone("battleArea")[0]!,
        resources = op.getCardsInZone("resourceArea");
      resolveUnitBattle(game, PLAYER_ONE, p.getCardsInZone("battleArea")[0]!, id);
      expect(op.getCardsInZone("trash")).toContain(id);
      chooseSingleTarget(op, p, resources, resources[index]!, [
        p.getCardsInZone("resourceArea")[0]!,
        id,
      ]);
      expect(resources.map((r) => op.isExhausted(r))).toEqual([false, index !== 1, false]);
      expect(op.getCardsInZone("resourceArea")).toEqual(resources);
    });
  });
});
