import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectCombat,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { cosmicFlareRed } from "../instants/cosmic-flare.ts";
import { dash } from "../heroes/dash.ts";
import { autumnSTouchBlue } from "./autumn-s-touch.ts";
import { oscilio } from "../heroes/oscilio.ts";
import { volatileFluxorRed, volatileFluxorYellow, volatileFluxorBlue } from "./volatile-fluxor.ts";

describe("Volatile Fluxor (OMN178) AAA", () => {
  it.each([
    { card: volatileFluxorRed, expected: 3 },
    { card: volatileFluxorYellow, expected: 2 },
    { card: volatileFluxorBlue, expected: 1 },
  ])(
    "$card.slug gains power when the controller plays an instant during reactions",
    ({ card, expected }) => {
      const game = FabTestEngine.start(
        {
          hero: oscilio,
          hand: [card, cosmicFlareRed],
          resourcePoints: 1,
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Oscilio = game.as(oscilio);
      Oscilio.attackWith(card);
      expectCombat(game).toHaveAttackPower(0);
      game.advanceCombatTo("reaction");
      Oscilio.play(cosmicFlareRed);
      game.passBoth();
      expectFabCard(Oscilio, cosmicFlareRed).toBeIn("graveyard");
      expectCombat(game).toHaveAttackPower(expected);
      game.closeCombat({ ordering: "listed" });
      expectFabPlayer(game.as(dash)).toHaveLife(20 - expected);
      expectFabPlayer(Oscilio).toHaveAP(1).toHaveTokenCount("lightning-flow", 1);
    },
  );

  it("happy: printed 0{p} without an instant this chain link, and go again refunds", () => {
    const game = FabTestEngine.start(
      { hero: oscilio, hand: [volatileFluxorRed], actionPoints: 1, deck: 6 },
      { hero: dash, life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Oscilio = game.as(oscilio);

    Oscilio.attackWith(volatileFluxorRed);
    expectCombat(game).toHaveAttackPower(0);
    expectCombat(game).toHaveKeyword("go-again");
    game.helpers.resolveRestOfCombat();

    expectFabPlayer(game.as(dash)).toHaveLife(20);
    expectFabPlayer(Oscilio).toHaveAP(1);
    expectFabPlayer(Oscilio).toHaveTokenCount("lightning-flow", 0);
    expectFabCard(Oscilio, volatileFluxorRed).toBeIn("graveyard");
  });

  it("boundary: without an instant this stays at 0{p} and a miss creates no token", () => {
    const game = FabTestEngine.start(
      { hero: oscilio, hand: [volatileFluxorRed], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [autumnSTouchBlue], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Oscilio = game.as(oscilio);

    Oscilio.attackWith(volatileFluxorRed);
    expectCombat(game).toHaveAttackPower(0);
    game.advanceCombatTo("defend");
    game.as(dash).defendWith(autumnSTouchBlue);
    game.helpers.resolveRestOfCombat();

    expectFabPlayer(game.as(dash)).toHaveLife(20);
    expectFabPlayer(Oscilio).toHaveTokenCount("lightning-flow", 0);
  });
});
