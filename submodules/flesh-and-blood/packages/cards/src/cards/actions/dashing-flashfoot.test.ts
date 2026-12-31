import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { mauvrionSkiesBlue } from "./mauvrion-skies.ts";
import { nimblismBlue } from "./nimblism.ts";
import { zapRed } from "./zap.ts";
import { dash } from "../heroes/dash.ts";
import { vynnset } from "../heroes/vynnset.ts";

import { dashingFlashfootYellow } from "./dashing-flashfoot.ts";

describe("Dashing Flashfoot (OMN053)", () => {
  it.each([false, true])(
    "creates one embodiment-of-lightning even after earlier damage by another card (prior=$0)",
    (prior) => {
      const game = FabTestEngine.start(
        {
          hero: vynnset,
          hand: prior ? [zapRed, dashingFlashfootYellow] : [dashingFlashfootYellow],
          actionPoints: 2,
          resourcePoints: 1,
          deck: 6,
        },
        { hero: dash, hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Vynnset = game.as(vynnset);
      const Dash = game.as(dash);
      if (prior) {
        Vynnset.play(zapRed, { target: Dash.id });
        game.untilIdle();
        expectFabPlayer(Vynnset).toHaveTokenCount("embodiment-of-lightning", 0);
      }
      Vynnset.playAttack(dashingFlashfootYellow);
      game.closeCombat({ ordering: "listed" });
      expectFabPlayer(Dash).toHaveLife(prior ? 14 : 17);
      expectFabPlayer(Vynnset).toHaveTokenCount("embodiment-of-lightning", 1);
      expectFabCard(Vynnset, dashingFlashfootYellow).toBeIn("graveyard");
    },
  );

  it("Quickstrike deals arcane damage first. Combat damage creates no second token", () => {
    const game = FabTestEngine.start(
      {
        hero: vynnset,
        hand: [mauvrionSkiesBlue, dashingFlashfootYellow],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Vynnset = game.as(vynnset);
    const Dash = game.as(dash);
    Vynnset.play(mauvrionSkiesBlue);
    game.untilIdle();
    Vynnset.playAttack(dashingFlashfootYellow);
    game.advanceUntil({ stopAt: "defend", ordering: "listed" });
    expectFabPlayer(Dash).toHaveLife(19);
    expectFabPlayer(Vynnset).toHaveTokenCount("embodiment-of-lightning", 1);
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(Dash).toHaveLife(15);
    expectFabPlayer(Vynnset).toHaveTokenCount("embodiment-of-lightning", 1);
  });

  it("creates nothing on a fully blocked attack", () => {
    const game = FabTestEngine.start(
      {
        hero: vynnset,
        hand: [dashingFlashfootYellow],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [nimblismBlue, nimblismBlue], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Vynnset = game.as(vynnset);
    Vynnset.playAttack(dashingFlashfootYellow);
    game.as(dash).defendWith(nimblismBlue, nimblismBlue);
    game.closeCombat();
    expectFabPlayer(game.as(dash)).toHaveLife(20);
    expectFabPlayer(Vynnset).toHaveTokenCount("embodiment-of-lightning", 0);
  });
});
