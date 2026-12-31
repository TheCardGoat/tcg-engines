import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  expectCombat,
} from "@tcg/flesh-and-blood-engine/testing";
import { tourneyFlipVisor } from "./tourney-flip-visor.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { cutToShredsRed } from "../actions/cut-to-shreds.ts";
import { morbidShears } from "../weapons/morbid-shears.ts";

describe("Tourney Flip Visor (SPW005) AAA", () => {
  // Only the defensive equipment interaction is available in two-player
  // play. Flipping the Event deck has no two-player implementation.
  it.each([true, false])(
    "piercing sees the visor as defending equipment despite its zero defense (%s)",
    (defend) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          weapon1: [morbidShears],
          hand: [cutToShredsRed],
          actionPoints: 1,
          resourcePoints: 3,
          deck: 6,
        },
        { hero: dash, head: [tourneyFlipVisor], life: 20, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.playAttack(cutToShredsRed, { optionals: "accept", entityTargets: "maximum" });
      expectCombat(game).toHaveAttackPower(7);
      if (defend) Dash.defendWith(tourneyFlipVisor);
      else Dash.defendWith();
      game.closeCombat({ optionals: "decline" });
      expectFabPlayer(Dash).toHaveLife(defend ? 11 : 13);
      expectFabCard(Dash, tourneyFlipVisor).toBeIn("head");
    },
  );
});
