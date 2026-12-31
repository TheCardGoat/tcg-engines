import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, keyword } from "../../../../engine/src/index.ts";
import { expectTankAssignment } from "../testing/keywords.ts";
import {
  crasher,
  unit,
  gear,
  rune,
  resources,
  settle,
} from "../testing/radiance-punch-crasher-shield-burn.ts";

describe("Party Crasher", () => {
  it("must be assigned combat damage before other units", () => {
    expectTankAssignment(crasher);
  });
  it.each([0, 2, 10])(
    "discounts one per friendly exhausted unit, with an Energy floor and Power retained: %s",
    (count) => {
      const g = new RiftboundTestEngine({
        p1: {
          hand: [crasher],
          board: [
            ...resources(),
            { cardId: unit },
            ...Array.from({ length: count }, () => ({ cardId: unit, ready: false })),
            { cardId: gear, ready: false },
          ],
        },
        p2: {
          board: [
            { cardId: unit, ready: false },
            { cardId: unit, ready: false },
          ],
        },
      });
      const card = g.id("p1", crasher, "hand");
      g.energy("p1", Math.max(0, 9 - count));
      g.playerOne.expectFailure({ type: "play", card });
      g.power("p1", rune, 1);
      g.playerOne.play(card);
      settle(g);
      expect(g.state.players.p1.energy).toBe(0);
      expect(g.state.players.p1.power.order ?? 0).toBe(0);
      expect(keyword(g.state, g.state.cards[card], "tank")).toBe(1);
    },
  );
});
