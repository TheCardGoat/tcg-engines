import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { vynnset } from "../heroes/vynnset.ts";
import { runicReavingRed } from "../actions/runic-reaving.ts";
import { runechant } from "../tokens/runechant.ts";
import { cleansingLightYellow } from "../actions/cleansing-light.ts";
import { runechantOfEnvyYellow } from "./runechant-of-envy.ts";

/**
 * Runechant of Envy Yellow (IAR152) — Runeblade Instant Aura.
 *
 * Printed: This counts as a Runechant. When an attack usurps this, gain
 * 1{h}.
 * When this is destroyed, create a Runechant token.
 */

describe("Runechant of Envy (IAR152) AAA", () => {
  it("happy: destroyed by a yellow aura-destroy, a fresh Runechant is created", () => {
    const game = FabTestEngine.start(
      {
        hero: vynnset,
        arena: [runechantOfEnvyYellow],
        hand: [cleansingLightYellow],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Vynnset = game.as(vynnset);

    Vynnset.play(cleansingLightYellow);
    game.helpers.resolveUntilIdle({ entityTargetCanonicalId: runechantOfEnvyYellow.canonicalId });

    expectFabCard(Vynnset, runechantOfEnvyYellow).toBeIn("graveyard");
    expectFabPlayer(Vynnset).toHaveTokenCount("runechant", 1);
  });

  for (const chosen of [true, false]) {
    it(`grants life only when Envy itself pays for Usurp (chosen: ${chosen})`, () => {
      const game = FabTestEngine.start(
        {
          hero: vynnset,
          hand: [runicReavingRed],
          arena: [runechantOfEnvyYellow, runechant],
          deck: 6,
          life: 15,
          resourcePoints: 0,
          actionPoints: 1,
        },
        { hero: dash, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const player = game.as(vynnset);
      const cost = player.cardIn("arena", chosen ? runechantOfEnvyYellow : runechant);
      game.playInstance(
        player.id,
        player.cardIn("hand", runicReavingRed).instanceId,
        {},
        "explicit",
      );
      player.targetRequired(cost);
      game.advanceUntil({ stopAt: "defend", entityTargets: "minimum" });

      // The unchosen aura also destroys itself when the attack is played.
      expectFabCard(player, runechantOfEnvyYellow).toBeIn("graveyard");
      expectFabPlayer(player).toHaveLife(chosen ? 16 : 15);
    });
  }
});
