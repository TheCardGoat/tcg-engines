import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { woundExtractionRed } from "./wound-extraction.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { spiderSBite } from "../weapons/spider-s-bite.ts";
import { nimblismBlue } from "../actions/nimblism.ts";

describe("Wound Extraction (AMO013) AAA", () => {
  it.each([true, false])(
    "checks a previous dagger hit on this combat chain, prior hit = %s",
    (hit) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          weapon1: [spiderSBite],
          hand: [woundExtractionRed],
          resourcePoints: 3,
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, life: 20, hand: [nimblismBlue], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.activateAttack(spiderSBite);
      if (!hit) Dash.defendWith(nimblismBlue);
      game.advanceUntil({ stopAt: "resolution", ordering: "listed" });
      Bravo.playAttack(woundExtractionRed);
      if (hit) {
        game.advanceToDecision(Bravo, "effect-resolution");
        Bravo.choose("frailty");
      }
      game.closeCombat({ ordering: "listed" });
      expectFabPlayer(Dash).toHaveTokenCount("frailty", hit ? 1 : 0);
    },
  );
});
