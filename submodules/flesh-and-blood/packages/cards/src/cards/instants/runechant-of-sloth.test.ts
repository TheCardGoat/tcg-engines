import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
  expectCombat,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { vynnset } from "../heroes/vynnset.ts";
import { runicReavingRed } from "../actions/runic-reaving.ts";
import { runechant } from "../tokens/runechant.ts";
import { cleansingLightYellow } from "../actions/cleansing-light.ts";
import { runechantOfSlothYellow } from "./runechant-of-sloth.ts";

describe("Runechant of Sloth", () => {
  it("happy: destroyed by a yellow aura-destroy, a fresh Runechant is created", () => {
    const game = FabTestEngine.start(
      {
        hero: vynnset,
        arena: [runechantOfSlothYellow],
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
    game.helpers.resolveUntilIdle({ entityTargetCanonicalId: runechantOfSlothYellow.canonicalId });

    expectFabCard(Vynnset, runechantOfSlothYellow).toBeIn("graveyard");
    expectFabPlayer(Vynnset).toHaveTokenCount("runechant", 1);
  });

  for (const chosen of [true, false]) {
    it(`gives the usurping attack go again only when Sloth itself pays for Usurp (chosen: ${chosen})`, () => {
      const game = FabTestEngine.start(
        {
          hero: vynnset,
          hand: [runicReavingRed],
          arena: [runechantOfSlothYellow, runechant],
          deck: 6,
          life: 15,
          resourcePoints: 0,
          actionPoints: 1,
        },
        { hero: dash, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const player = game.as(vynnset);
      const cost = player.cardIn("arena", chosen ? runechantOfSlothYellow : runechant);
      game.playInstance(
        player.id,
        player.cardIn("hand", runicReavingRed).instanceId,
        {},
        "explicit",
      );
      player.targetRequired(cost);
      game.advanceUntil({ stopAt: "defend", entityTargets: "minimum" });

      // The unchosen aura also destroys itself when the attack is played.
      expectFabCard(player, runechantOfSlothYellow).toBeIn("graveyard");
      if (chosen) expectCombat(game).toHaveKeyword("go-again");
      else expectCombat(game).notToHaveKeyword("go-again");
      game.as(dash).defendWith();
      game.helpers.resolveUntilIdle({ entityTargets: "minimum", ordering: "listed" });
      expectFabPlayer(player).toHaveAP(chosen ? 1 : 0);
    });
  }
});
