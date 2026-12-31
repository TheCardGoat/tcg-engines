import { visibleNumbers, drawFixture } from "../../../test-helpers/visible-zone-test-helpers.ts";
import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  activeResources,
  restedResources,
  createMockPilot,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";

import { gd06GmCannon010 } from "./010-gm-cannon-ii.ts";

/** @behavioral-proof complete */
describe("GM Cannon \u2161 (GD06-010)", () => {
  describePlayLimits(gd06GmCannon010, 3, 2);
  describe("【When Linked】Draw 1.", () => {
    it.each([true, false])(
      "draws exactly one only when the Pilot has Albion Squad (%s)",
      (linked) => {
        const pilot = createMockPilot({
          level: 0,
          cost: 0,
          traits: linked ? ["albion squad"] : ["earth federation"],
        });
        const { next, deck } = drawFixture();
        const game = GundamTestEngine.create({
          hand: [gd06GmCannon010, pilot],
          resourceArea: [...activeResources(2), ...restedResources(1)],
          deck,
        });
        const p = game.asPlayer(PLAYER_ONE);
        expectSuccess(p.deployUnit(gd06GmCannon010));
        expect(p.deckCount()).toBe(5);
        expectSuccess(p.assignPilot(pilot, gd06GmCannon010));
        expect(visibleNumbers(p, "hand")).toEqual(linked ? [next.cardNumber] : []);
        expect(p.deckCount()).toBe(linked ? 4 : 5);
        expect(p.getBoardView().pendingChoice).toBeUndefined();
      },
    );
  });
});
