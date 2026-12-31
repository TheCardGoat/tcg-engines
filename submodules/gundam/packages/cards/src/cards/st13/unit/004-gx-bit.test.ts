import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import {
  expectPrivateLook,
  inspectionBase,
  inspectTopFirst,
} from "../../../test-helpers/deck-look-test-helpers.ts";
import { st13GxBit004 } from "./004-gx-bit.ts";

/** @behavioral-proof complete */
describe("GX-Bit (ST13-004)", () => {
  describePlayLimits(st13GxBit004, 2, 2);
  describe("【Deploy】Look at the top card of your deck. Return it to the top or bottom of your deck.", () => {
    it.each(["top", "bottom"] as const)("returns only the top card to the %s", (where) => {
      const game = GundamTestEngine.create(
        {
          hand: [st13GxBit004],
          baseSection: [inspectionBase()],
          deck: 4,
          resourceArea: activeResources(2),
        },
        { deck: 4 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.deployUnit(st13GxBit004));
      const { index, prompt, rejectInvalid } = expectPrivateLook(p, op, 1);
      expect(prompt).toMatchObject({ returnMode: "topAndBottom", legalTutorCardIds: [] });
      rejectInvalid();
      const id = prompt.revealedCardIds[0]!;
      expectFailure(
        p.resolveEffect({ deckLookAnswers: { [index]: { toTrash: [id] } } }),
        "INVALID_DECK_LOOK_ROUTING",
      );
      expectSuccess(
        p.resolveEffect({
          deckLookAnswers: { [index]: where === "top" ? { toTop: [id] } : { toBottom: [id] } },
        }),
      );
      expect(p.deckCount()).toBe(4);
      expect(inspectTopFirst(p, op).indexOf(id)).toBe(where === "top" ? 0 : 3);
      expect(p.getHand()).toEqual([]);
      expect(p.getBoardView().pendingChoice).toBeUndefined();
    });
  });
});
