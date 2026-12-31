import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockBase,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { expectBreachAbility } from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { gd06GundamKimarisVidar038 } from "./038-gundam-kimaris-vidar.ts";

/** @behavioral-proof complete */
describe("Gundam Kimaris Vidar (GD06-038)", () => {
  describePlayLimits(gd06GundamKimarisVidar038, 7, 6);
  describe("<Breach 3> (During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)", () => {
    it("deals Breach 3 on destruction", () => expectBreachAbility(gd06GundamKimarisVidar038, 3));
  });
  describe("【When Paired】Choose 1 enemy Unit with the highest Lv. Deal 3 damage to it.", () => {
    it.each([0, 1])("Q510 chooses only one of the highest-level enemies (index %i)", (index) => {
      const pilot = createMockPilot({ cost: 0, level: 0 });
      const game = GundamTestEngine.create(
        {
          hand: [pilot],
          play: [gd06GundamKimarisVidar038, createMockUnit({ level: 10 })],
          resourceArea: activeResources(1),
        },
        {
          play: [8, 8, 5].map((level, i) => ({
            card: createMockUnit({ level, hp: 6, ap: i + 1 }),
            exhausted: i === 1,
          })),
          hand: [createMockUnit({ level: 10 })],
          baseSection: [createMockBase({ level: 10 })],
        },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = op.getCardsInZone("battleArea");
      expectSuccess(p.assignPilot(pilot, gd06GundamKimarisVidar038));
      chooseSingleTarget(p, op, ids.slice(0, 2), ids[index]!, [
        ids[2]!,
        p.getCardsInZone("battleArea")[1]!,
        op.getCardsInZone("baseSection")[0]!,
      ]);
      expect(ids.map((id) => op.getDamage(id))).toEqual(index === 0 ? [3, 0, 0] : [0, 3, 0]);
    });
  });
});
