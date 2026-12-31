import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  createMockCommand,
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import { expectPrivateLook, inspectionBase } from "../../../test-helpers/deck-look-test-helpers.ts";
import { st13HamanKarn011 } from "./011-haman-karn.ts";

/** @behavioral-proof complete */
describe("Haman Karn (ST13-011)", () => {
  describePlayLimits(st13HamanKarn011, 6, 1);
  describePilotBurst(st13HamanKarn011);
  describe("【When Paired】Look at the top 5 cards of your deck. You may reveal 1 Pilot card whose Lv. is equal to or lower than this Unit among them and add it to your hand. Return the remaining cards randomly to the bottom of your deck.", () => {
    function setup(level = 4) {
      const unit = createMockUnit({ level });
      const game = GundamTestEngine.create(
        {
          play: [unit],
          baseSection: [inspectionBase()],
          hand: [st13HamanKarn011],
          resourceArea: [...activeResources(1), ...restedResources(5)],
          deck: [
            createMockPilot({ level: 1 }),
            createMockUnit({ level: 1 }),
            createMockCommand({ level: 1 }),
            createMockPilot({ level: 6 }),
            createMockPilot({ level: 4 }),
            createMockPilot({ level: 2 }),
          ],
        },
        { deck: 5 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.assignPilot(st13HamanKarn011, unit));
      return { p, ...expectPrivateLook(p, op, 5) };
    }
    it.each([2, 4, 6])(
      "uses the paired Unit's level %i instead of the Pilot level for matching",
      (level) => {
        const check = setup(level);
        const { prompt, p } = check;
        expect(prompt.legalTutorCardIds).toEqual(prompt.revealedCardIds.slice(0, level / 2));
        const id = prompt.legalTutorCardIds.at(-1)!;
        check.randomBottom(id);
        expect(p.getHand()).toEqual([id]);
      },
    );
    it("rejects a higher-level Pilot, non-Pilot and a card outside the five", () => {
      const check = setup();
      for (const id of [...check.prompt.revealedCardIds.slice(2), "outside-look"])
        expectFailure(check.select(id), "INVALID_DECK_LOOK_TUTOR");
      check.randomBottom();
    });
    it("Q458 always looks even when no card will be taken", () => {
      const check = setup(1);
      expect(check.prompt.legalTutorCardIds).toEqual([]);
      check.rejectInvalid();
      check.randomBottom();
      expect(check.p.getHand()).toHaveLength(0);
    });
  });
});
