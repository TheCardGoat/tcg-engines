import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabCard,
  expectFabToken,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { backAlleyBilebankYellow } from "./back-alley-bilebank.ts";
import { azalea } from "../heroes/azalea.ts";
import { dash } from "../heroes/dash.ts";
import { snatchRed } from "../actions/snatch.ts";
import { zeroToSixtyRed } from "../actions/zero-to-sixty.ts";

describe("Back Alley Bilebank (FAB526) AAA", () => {
  it.each([true, false])(
    "chooses who receives the disease from a face-up activated move, self %s",
    (self) => {
      const game = FabTestEngine.start(
        {
          hero: azalea,
          arsenal: [snatchRed],
          hand: [],
          deck: 6,
          deckTop: [backAlleyBilebankYellow],
          actionPoints: 1,
        },
        { hero: dash, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Azalea = game.as(azalea);
      const Dash = game.as(dash);
      Azalea.activate(azalea, { entityTargets: "maximum" });
      game.advanceToDecision(Azalea, "effect-resolution");
      Azalea.choose(self ? "option-0" : "option-1");
      game.untilIdle();
      expectFabCard(Azalea, backAlleyBilebankYellow).toBeIn("arsenal").toBeFaceUp();
      expectFabToken(game, "exertion").toHaveCount(1);
      expectFabCard(self ? Azalea : Dash, fabToken("exertion")).toBeIn("arena");
    },
  );
  it("does not trigger when banished as an additional cost to boost", () => {
    const game = FabTestEngine.start(
      {
        hero: dash,
        hand: [zeroToSixtyRed],
        deck: 6,
        deckTop: [backAlleyBilebankYellow],
        actionPoints: 1,
      },
      { hero: azalea, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    Dash.playAttack(zeroToSixtyRed, { boost: true });
    game.closeCombat();
    expectFabCard(Dash, backAlleyBilebankYellow).toBeIn("banished");
    expectFabToken(game, "exertion").toHaveCount(0);
  });
});
