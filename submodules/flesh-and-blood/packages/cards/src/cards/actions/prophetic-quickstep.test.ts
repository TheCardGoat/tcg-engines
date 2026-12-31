import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { mauvrionSkiesBlue } from "./mauvrion-skies.ts";
import { nimblismBlue } from "./nimblism.ts";
import { runechant } from "../tokens/runechant.ts";
import { zapRed } from "./zap.ts";
import { dash } from "../heroes/dash.ts";
import { vynnset } from "../heroes/vynnset.ts";

import { propheticQuickstepYellow } from "./prophetic-quickstep.ts";

describe("Prophetic Quickstep (OMN055)", () => {
  it.each([false, true])(
    "creates one ponder even after earlier damage by another card (prior=$0)",
    (prior) => {
      const game = FabTestEngine.start(
        {
          hero: vynnset,
          hand: prior ? [zapRed, propheticQuickstepYellow] : [propheticQuickstepYellow],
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
        expectFabPlayer(Vynnset).toHaveTokenCount("ponder", 0);
      }
      Vynnset.playAttack(propheticQuickstepYellow);
      game.closeCombat({ ordering: "listed" });
      expectFabPlayer(Dash).toHaveLife(prior ? 14 : 17);
      expectFabPlayer(Vynnset).toHaveTokenCount("ponder", 1);
      expectFabCard(Vynnset, propheticQuickstepYellow).toBeIn("graveyard");
    },
  );

  it("Quickstrike deals arcane damage first. Combat damage creates no second token", () => {
    const game = FabTestEngine.start(
      {
        hero: vynnset,
        hand: [mauvrionSkiesBlue, propheticQuickstepYellow],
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
    Vynnset.playAttack(propheticQuickstepYellow);
    game.advanceUntil({ stopAt: "defend", ordering: "listed" });
    expectFabPlayer(Dash).toHaveLife(19);
    expectFabPlayer(Vynnset).toHaveTokenCount("ponder", 1);
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(Dash).toHaveLife(15);
    expectFabPlayer(Vynnset).toHaveTokenCount("ponder", 1);
  });

  it("an independent Runechant deals damage, then the blocked attack creates no Ponder", () => {
    const game = FabTestEngine.start(
      {
        hero: vynnset,
        hand: [propheticQuickstepYellow],
        arena: [runechant],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [nimblismBlue, nimblismBlue], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Vynnset = game.as(vynnset);
    Vynnset.playAttack(propheticQuickstepYellow);
    game.as(dash).defendWith(nimblismBlue, nimblismBlue);
    game.closeCombat();
    expectFabPlayer(game.as(dash)).toHaveLife(19);
    expectFabPlayer(Vynnset).toHaveTokenCount("ponder", 0);
  });
});
