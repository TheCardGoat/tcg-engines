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
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { expectPrivateLook, inspectionBase } from "../../../test-helpers/deck-look-test-helpers.ts";
import { st13Gfred005 } from "./005-gfred.ts";

/** @behavioral-proof complete */
describe("GFreD (ST13-005)", () => {
  describePlayLimits(st13Gfred005, 3, 2);
  describe("【Deploy】If 4 or more enemy Units are in play, look at the top 5 cards of your deck. You may reveal 1 Pilot card among them and add it to your hand. Return the remaining cards randomly to the bottom of your deck.", () => {
    function setup(enemies = 4, noPilots = false) {
      const deck = Array.from({ length: 6 }, (_, i) =>
        i % 2 === 0 && !noPilots ? createMockPilot({ level: 8 }) : createMockUnit(),
      );
      const game = GundamTestEngine.create(
        {
          hand: [st13Gfred005],
          baseSection: [inspectionBase()],
          resourceArea: [...activeResources(2), ...restedResources(1)],
          deck,
        },
        { play: Array.from({ length: enemies }, () => createMockUnit()), deck: 5 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const before = p.deckCount();
      expectSuccess(p.deployUnit(st13Gfred005));
      return { p, op, before };
    }
    it.each([4, 5])("reveals the selected Pilot to both players with %i enemy Units", (n) => {
      const { p, op } = setup(n);
      const check = expectPrivateLook(p, op, 5);
      const ids = check.prompt.revealedCardIds;
      expect(check.prompt.legalTutorCardIds).toEqual([ids[1], ids[3]]);
      expectFailure(check.select("outside-look"), "INVALID_DECK_LOOK_TUTOR");
      expectFailure(check.select(ids[2]!), "INVALID_DECK_LOOK_TUTOR");
      check.randomBottom(ids[3]!);
      expect(p.getHand()).toEqual([ids[3]]);
      expect(op.getBoardView().players[PLAYER_ONE]).toMatchObject({ handCount: 1 });
    });
    it.each([true, false])(
      "Q457 requires the look and permits adding nothing (no Pilots %s)",
      (noPilots) => {
        const { p, op } = setup(4, noPilots);
        const check = expectPrivateLook(p, op, 5);
        check.rejectInvalid();
        check.randomBottom();
        expect(p.getHand()).toHaveLength(0);
      },
    );
    it("does not look with three enemy Units", () => {
      const { p, before } = setup(3);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
      expect(p.deckCount()).toBe(before);
    });
  });
});
