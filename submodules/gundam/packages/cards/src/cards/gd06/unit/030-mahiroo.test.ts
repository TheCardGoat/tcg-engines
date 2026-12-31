import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  activeResources,
  expectSuccess,
  PLAYER_ONE,
  createMockUnit,
  createMockBase,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";

import { gd06Mahiroo030 } from "./030-mahiroo.ts";

/** @behavioral-proof complete */
describe("Mahiroo (GD06-030)", () => {
  describePlayLimits(gd06Mahiroo030, 3, 2);
  describe("While you have 3 or more other (Ghingnham Fleet)/(Long-Range Weapon) Units in play, this Unit gets AP+2.", () => {
    it.each([1, 2, 3, 4])("counts %i other Units of either trait, once each", (count) => {
      const group = [
        ["ghingnham fleet", "long-range weapon"],
        ["long-range weapon"],
        ["ghingnham fleet"],
        ["long-range weapon"],
      ];
      const game = GundamTestEngine.create(
        {
          hand: [gd06Mahiroo030],
          resourceArea: activeResources(3),
          play: [
            ...group.slice(0, count).map((traits) => createMockUnit({ traits, ap: 2 })),
            createMockUnit({ traits: ["zeon"], ap: 2 }),
          ],
          trash: [createMockUnit({ traits: ["ghingnham fleet"] })],
          baseSection: [createMockBase({ traits: ["long-range weapon"] })],
        },
        { play: [createMockUnit({ traits: ["ghingnham fleet"] })] },
      );
      const p = game.asPlayer(PLAYER_ONE);
      expectSuccess(p.deployUnit(gd06Mahiroo030));
      expect(p.getVisibleCard(gd06Mahiroo030)?.effectiveAp).toBe(count >= 3 ? 4 : 2);
      expect(p.getVisibleCard(p.getCardsInZone("battleArea")[0]!)?.effectiveAp).toBe(2);
    });
  });
});
