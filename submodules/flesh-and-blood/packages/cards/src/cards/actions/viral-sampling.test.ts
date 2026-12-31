import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { viralSamplingRed, viralSamplingYellow, viralSamplingBlue } from "./viral-sampling.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { uzuri } from "../heroes/uzuri.ts";

describe("Viral Sampling (MPA106) AAA", () => {
  describe.each([viralSamplingRed, viralSamplingYellow, viralSamplingBlue])("%s", (card) => {
    it.each([
      [dash, true, 1],
      [uzuri, false, 0],
    ] as const)("checks the hero hit for the printed task", (defender, infected, earned) => {
      const game = FabTestEngine.start(
        { hero: bravo, hand: [card], actionPoints: 1, deck: 6 },
        {
          hero: defender,
          arena: infected ? [fabToken("bloodrot-pox")] : [],
          hand: [],
          life: 20,
          deck: 6,
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      Bravo.playAttack(card);
      expectFabPlayer(Bravo).toHaveTokenCount("silver", 0);
      game.closeCombat();
      expectFabPlayer(Bravo).toHaveTokenCount("silver", earned);
    });
  });
});
