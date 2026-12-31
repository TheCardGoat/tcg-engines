import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";

import { gd06ChalliaBullGq083 } from "./083-challia-bull-gq.ts";

/** @behavioral-proof complete */
describe("Challia Bull (GQ) (GD06-083)", () => {
  describePlayLimits(gd06ChalliaBullGq083, 5, 1);
  describePilotBurst(gd06ChalliaBullGq083);

  // No separate choice. Both Link and Repair must apply to the attacking Unit.
  describe("【During Link】While this Unit has<Repair>, it gains<High-Maneuver>.", () => {
    function attack(link: boolean, repair: boolean, otherAttacks = false) {
      const host = createMockUnit({
        ap: 1,
        hp: 5,
        linkCondition: link ? "[Challia Bull (GQ)]" : "[Other]",
        keywordEffects: repair ? [{ keyword: "Repair", value: 2 }] : [],
      });
      const other = createMockUnit({ keywordEffects: [{ keyword: "Repair", value: 1 }] });
      const blocker = createMockUnit({ keywordEffects: [{ keyword: "Blocker" }] });
      const game = GundamTestEngine.create(
        {
          play: [host, other],
          hand: [gd06ChalliaBullGq083],
          resourceArea: [...activeResources(1), ...restedResources(4)],
        },
        { play: [blocker] },
      );
      const p1 = game.asPlayer(PLAYER_ONE),
        p2 = game.asPlayer(PLAYER_TWO),
        id = p1.getHand()[0]!;
      expectSuccess(p1.assignPilot(gd06ChalliaBullGq083, host));
      expect(p1.getPilotId(host)).toBe(id);
      expect(p1.getCardZone(id)).toBe(`battleArea:${PLAYER_ONE}`);
      expectSuccess(p1.enterBattle(otherAttacks ? other : host, "direct"));
      return { p2, blocker };
    }
    it("prevents a block with both requirements satisfied", () => {
      const { p2, blocker } = attack(true, true);
      expectFailure(p2.declareBlock(blocker), "CANNOT_BLOCK_HIGH_MANEUVER");
      expect(p2.isExhausted(blocker)).toBe(false);
    });
    it("does not grant High-Maneuver for pairing without Link", () => {
      const { p2, blocker } = attack(false, true);
      expectSuccess(p2.declareBlock(blocker));
    });
    it("requires Repair on the host even when another Unit has it", () => {
      const { p2, blocker } = attack(true, false);
      expectSuccess(p2.declareBlock(blocker));
    });
    it("allows a block on another friendly Unit with Repair", () => {
      const { p2, blocker } = attack(true, true, true);
      expectSuccess(p2.declareBlock(blocker));
    });
  });
});
