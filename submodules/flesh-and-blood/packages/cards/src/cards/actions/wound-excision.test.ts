import { describe, it, expect } from "vitest";
import { FabTestEngine, FAB_MANUAL_HARNESS } from "@tcg/flesh-and-blood-engine/testing";
import { woundExcisionRed } from "./wound-excision.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { spiderSBite } from "../weapons/spider-s-bite.ts";
import { nimblismBlue } from "../actions/nimblism.ts";

describe("Wound Excision (MPA050) AAA", () => {
  it.each([true, false])(
    "checks a previous dagger hit on this combat chain, prior hit = %s",
    (hit) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          weapon1: [spiderSBite],
          hand: [woundExcisionRed],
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
      Bravo.playAttack(woundExcisionRed);

      game.closeCombat({ ordering: "listed" });
      expect(Dash.zone("banished")).toHaveLength(hit ? 2 : 0);
    },
  );
});
