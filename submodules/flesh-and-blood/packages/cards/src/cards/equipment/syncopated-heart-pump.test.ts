import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { syncopatedHeartPump } from "./syncopated-heart-pump.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { zeroToSixtyRed } from "../actions/zero-to-sixty.ts";
import { madnessSpiralBlue } from "../actions/madness-spiral.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Syncopated Heart Pump (AMG004) AAA", () => {
  it.each([
    [true, madnessSpiralBlue, 1],
    [false, madnessSpiralBlue, 0],
    [true, zeroToSixtyRed, 0],
  ] as const)(
    "counts only opponent deck banishes after activation = %s with %s",
    (use, top, resources) => {
      const game = FabTestEngine.start(
        {
          hero: dash,
          chest: [syncopatedHeartPump],
          hand: [zeroToSixtyRed],
          deck: 6,
          deckTop: [top],
          actionPoints: 1,
        },
        { hero: bravo, life: 20, hand: [], deck: 6, deckTop: [snatchRed] },
        FAB_MANUAL_HARNESS,
      );
      const Dash = game.as(dash);
      if (use) {
        Dash.activate(syncopatedHeartPump);
        game.untilIdle();
        expectFabCard(Dash, syncopatedHeartPump).toBeTapped();
      }
      Dash.playAttack(zeroToSixtyRed, { boost: true });
      game.closeCombat();
      expectFabPlayer(Dash).toHaveResourceCount(resources);
      Dash.endTurn();
      game.untilIdle({ ordering: "listed" });
      expectFabCard(Dash, syncopatedHeartPump).toBeIn(use ? "graveyard" : "chest");
    },
  );
});
