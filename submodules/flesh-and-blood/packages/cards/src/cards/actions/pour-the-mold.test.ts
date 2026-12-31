import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { kano } from "../heroes/kano.ts";
import { underLoopBlue } from "./under-loop.ts";
import { mhzScriptYellow } from "./mhz-script.ts";
import { plasmaPurifierRed } from "./plasma-purifier.ts";
import { pourTheMoldRed, pourTheMoldBlue, pourTheMoldYellow } from "./pour-the-mold.ts";

/**
 * Pour the Mold Red (ARC014) — Mechanologist Action. Go again.
 *
 * Printed: Put a Mechanologist item with cost 2 or less from your hand
 * into the arena.
 * If you have boosted this turn, put a steam counter on it.
 */

describe("Pour the Mold (ARC014) AAA", () => {
  it.each([pourTheMoldRed, pourTheMoldYellow, pourTheMoldBlue])(
    "after a boost $slug adds a steam counter on top of the printed one",
    (card) => {
      const game = FabTestEngine.start(
        {
          hero: dash,
          hand: [underLoopBlue, card, mhzScriptYellow],
          resourcePoints: 3,
          actionPoints: 2,
          deck: 6,
        },
        { hero: kano, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Dash = game.as(dash);

      Dash.play(underLoopBlue, { boost: true });
      game.advanceUntil({ stopAt: "defend" });
      game.as(kano).defendWith();
      game.helpers.resolveUntilIdle({ optionalBoolean: false });

      Dash.play(card);
      game.helpers.resolveUntilIdle({
        entityTargetCanonicalId: mhzScriptYellow.canonicalId,
      });

      expectFabCard(Dash, mhzScriptYellow).toBeIn("arena");
      expectFabCard(Dash, mhzScriptYellow).toHaveCounters(2, "steam");
      expectFabPlayer(Dash).toHaveAP(1); // go again refund
    },
  );

  it.each([
    { card: pourTheMoldRed, legal: true },
    { card: pourTheMoldYellow, legal: false },
    { card: pourTheMoldBlue, legal: false },
  ])("$card.slug checks the cost of the item before putting it into play", ({ card, legal }) => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [card, plasmaPurifierRed], deck: 6 },
      { hero: kano, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    Dash.play(card);
    game.helpers.resolveUntilIdle({ entityTargets: "minimum" });
    expectFabCard(Dash, plasmaPurifierRed).toBeIn(legal ? "arena" : "hand");
    expectFabPlayer(Dash).toHaveAP(1);
  });

  it("without a boost the item keeps its single printed counter", () => {
    const game = FabTestEngine.start(
      {
        hero: dash,
        hand: [pourTheMoldRed, mhzScriptYellow],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: kano, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);

    Dash.play(pourTheMoldRed);
    game.helpers.resolveUntilIdle({
      entityTargetCanonicalId: mhzScriptYellow.canonicalId,
    });

    expectFabCard(Dash, mhzScriptYellow).toBeIn("arena");
    expectFabCard(Dash, mhzScriptYellow).toHaveCounters(1, "steam");
  });
});
