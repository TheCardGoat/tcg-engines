import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { viralAccelerantBlue } from "./viral-accelerant.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { silver } from "../tokens/silver.ts";
import { prowlRed } from "../actions/prowl.ts";

describe("Viral Accelerant (MPA063) AAA", () => {
  it.each([true, false])(
    "copies one token for each different disease name you control, infected = %s",
    (infected) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [prowlRed, viralAccelerantBlue],
          arena: infected
            ? [fabToken("inertia"), fabToken("inertia"), fabToken("bloodrot-pox"), silver]
            : [silver],
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, hand: [], arena: [fabToken("frailty")], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.playAttack(prowlRed);
      game.toReaction("attacker");
      Bravo.must.playReaction(viralAccelerantBlue);
      game.closeCombat({ ordering: "listed" });
      expectFabPlayer(Dash).toHaveTokenCount("inertia", infected ? 1 : 0);
      expectFabPlayer(Dash).toHaveTokenCount("bloodrot-pox", infected ? 1 : 0);
      expectFabPlayer(Dash).toHaveTokenCount("frailty", 1);
      expectFabPlayer(Dash).toHaveTokenCount("silver", 0);
      expectFabPlayer(Bravo).toHaveTokenCount("inertia", infected ? 2 : 0);
      expectFabPlayer(Bravo).toHaveTokenCount("bloodrot-pox", infected ? 1 : 0);
    },
  );
});
