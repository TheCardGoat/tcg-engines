import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { swapSpitRed, swapSpitYellow, swapSpitBlue } from "./swap-spit.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";

describe("Swap Spit (OBK034) AAA", () => {
  describe.each([
    [swapSpitRed, 3],
    [swapSpitYellow, 2],
    [swapSpitBlue, 1],
  ] as const)("%s", (card, defense) => {
    it.each([true, false])(
      "gives diseases using each original pool, both heroes have one = %s",
      (both) => {
        const game = FabTestEngine.start(
          {
            hero: bravo,
            hand: [woundingBlowRed],
            arena: both ? [fabToken("inertia")] : [],
            actionPoints: 1,
            deck: 6,
          },
          { hero: dash, hand: [card], arena: [fabToken("frailty")], life: 20, deck: 6 },
          FAB_MANUAL_HARNESS,
        );
        const Bravo = game.as(bravo);
        const Dash = game.as(dash);
        Bravo.playAttack(woundingBlowRed);
        game.toReaction("defender");
        Dash.must.playReaction(card);
        game.closeCombat({ ordering: "listed" });
        expectFabPlayer(Bravo).toHaveTokenCount("frailty", 1);
        expectFabPlayer(Dash).toHaveTokenCount("frailty", 0);
        expectFabPlayer(Bravo).toHaveTokenCount("inertia", 0);
        expectFabPlayer(Dash).toHaveTokenCount("inertia", both ? 1 : 0);
        expectFabPlayer(Dash).toHaveLife(16 + defense);
      },
    );
    it("commits two independent choices when both players have options", () => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [woundingBlowRed],
          arena: [fabToken("inertia"), fabToken("exertion")],
          actionPoints: 1,
          deck: 6,
        },
        {
          hero: dash,
          hand: [card],
          arena: [fabToken("frailty"), fabToken("bloodrot-pox")],
          life: 20,
          deck: 6,
        },
        { ...FAB_MANUAL_HARNESS, seed: "sample3" },
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.playAttack(woundingBlowRed);
      game.toReaction("defender");
      Dash.must.playReaction(card);
      game.closeCombat({ ordering: "listed" });
      // Two different results with this seed. Reusing the first draw
      // would send Inertia instead of Exertion to Dash.
      expectFabPlayer(Bravo).toHaveTokenCount("frailty", 1).toHaveTokenCount("inertia", 1);
      expectFabPlayer(Dash).toHaveTokenCount("bloodrot-pox", 1).toHaveTokenCount("exertion", 1);
    });
  });
});
