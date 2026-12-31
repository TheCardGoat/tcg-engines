import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { pickYourPoisonYellow } from "./pick-your-poison.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";

describe("Pick Your Poison (AMO023) AAA", () => {
  it.each(["frailty", "inertia", "bloodrot-pox"] as const)(
    "the opponent avoids %s and receives only the other two",
    (avoided) => {
      const game = FabTestEngine.start(
        { hero: bravo, hand: [pickYourPoisonYellow], actionPoints: 1, deck: 6 },
        { hero: dash, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.play(pickYourPoisonYellow);
      game.advanceToDecision(Dash, "effect-resolution");
      Dash.choose(avoided);
      game.untilIdle();
      for (const kind of ["frailty", "inertia", "bloodrot-pox"] as const) {
        expectFabPlayer(Dash).toHaveTokenCount(kind, avoided === kind ? 0 : 1);
        expectFabPlayer(Bravo).toHaveTokenCount(kind, 0);
      }
      expectFabPlayer(Bravo).toHaveAP(1);
    },
  );
});
