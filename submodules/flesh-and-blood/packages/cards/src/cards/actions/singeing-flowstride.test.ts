import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { bravo } from "../heroes/bravo.ts";
import { zapRed } from "./zap.ts";
import {
  singeingFlowstrideYellow,
  singeingFlowstrideBlue,
  singeingFlowstrideRed,
} from "./singeing-flowstride.ts";

/**
 * Singeing Flowstride Red (OMN071) — Lightning Runeblade Attack.
 *
 * Printed: Quickstrike - If this has go again, it gets "When this attacks
 * a hero, deal 1 arcane damage to them."
 * The first time this deals damage to a hero, create a Lightning Flow.
 */

describe("Singeing Flowstride (OMN071) AAA", () => {
  it.each([
    [singeingFlowstrideRed, 4],
    [singeingFlowstrideYellow, 3],
    [singeingFlowstrideBlue, 2],
  ] as const)(
    "creates a Lightning Flow after another source has dealt damage (%#)",
    (card, power) => {
      const game = FabTestEngine.start(
        { hero: bravo, hand: [zapRed, card], resourcePoints: 1, actionPoints: 2, deck: 6 },
        { hero: dash, hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.play(zapRed, { target: Dash.id });
      game.untilIdle();
      Bravo.playAttack(card);
      game.closeCombat({ ordering: "listed" });
      expectFabPlayer(Dash).toHaveLife(17 - power);
      expectFabPlayer(Bravo).toHaveTokenCount("lightning-flow", 1);
    },
  );

  it("happy: an unblocked swing lands its printed damage", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [singeingFlowstrideRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);

    Bravo.playAttack(singeingFlowstrideRed);
    Dash.defendWith();
    game.helpers.resolveUntilIdle({ ordering: "listed" });

    expectFabPlayer(Dash).toHaveLife(16); // 20 - 4
    expectFabPlayer(Bravo).toHaveTokenCount("lightning-flow", 1);
    expectFabCard(Bravo, singeingFlowstrideRed).toBeIn("graveyard");
  });
});
