import { describe, it } from "vitest";
import {
  expectFabCard,
  expectFabPlayer,
  expectFabUnplayable,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { blazeFiremind } from "../heroes/blaze-firemind.ts";
import { nullruneGloves } from "../equipment/nullrune-gloves.ts";
import { kano } from "../heroes/kano.ts";
import { zapRed, zapBlue } from "./zap.ts";
import { aetherWildfireRed } from "./aether-wildfire.ts";

describe("Aether Wildfire (EVR123) AAA", () => {
  it.each([
    { barrier: false, extra: 4 },
    { barrier: true, extra: 3 },
  ])(
    "on the opposing turn, adds $extra damage to each action after prevention",
    ({ barrier, extra }) => {
      const game = FabTestEngine.start(
        {
          hero: dash,
          arms: barrier ? [nullruneGloves] : [],
          resourcePoints: barrier ? 1 : 0,
          hand: [zapRed, zapBlue],
          actionPoints: 2,
          deck: 6,
        },
        { hero: kano, hand: [], resourcePoints: 5, life: 20, deck: [aetherWildfireRed] },
        FAB_MANUAL_HARNESS,
      );
      const Kano = game.as(kano);
      const Dash = game.as(dash);
      Dash.play(zapRed, { target: Kano.id });
      game.helpers.passPriorityTo(Kano);
      Kano.activate(kano);
      game.passBoth();
      Kano.chooseBoolean(true);
      Kano.chooseBoolean(true);
      game.helpers.passPriorityTo(Kano);
      Kano.play(aetherWildfireRed, { from: "banished", target: Dash.id });
      if (barrier) {
        game.passBoth();
        Dash.chooseOptions(Dash.expectDecision("option").options[0]!.id);
      }
      game.helpers.resolveUntilIdle();
      expectFabPlayer(Dash).toHaveLife(20 - extra);
      expectFabPlayer(Kano).toHaveLife(20 - 3 - extra);
      Dash.play(zapBlue, { target: Kano.id });
      game.helpers.resolveUntilIdle();
      expectFabPlayer(Kano).toHaveLife(20 - 4 - extra * 2);
    },
  );
  it("happy: deals 4 arcane without surge extras", () => {
    const game = FabTestEngine.start(
      {
        hero: blazeFiremind,
        hand: [aetherWildfireRed],
        resourcePoints: 2,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, life: 20, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Blaze = game.as(blazeFiremind);
    const Dash = game.as(dash);

    Blaze.play(aetherWildfireRed, { target: Dash.id });
    game.passBoth();

    expectFabPlayer(Dash).toHaveLife(16);
    expectFabPlayer(Blaze).toHaveHandCount(0);
    expectFabCard(Blaze, aetherWildfireRed).toBeIn("graveyard");
  });

  it("boundary: unpayable cost keeps the card in hand", () => {
    const game = FabTestEngine.start(
      {
        hero: blazeFiremind,
        hand: [aetherWildfireRed],
        resourcePoints: 0,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, life: 20, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Blaze = game.as(blazeFiremind);

    expectFabUnplayable(() => Blaze.play(aetherWildfireRed, { target: game.as(dash).id }));
    expectFabCard(Blaze, aetherWildfireRed).toBeIn("hand");
    expectFabPlayer(game.as(dash)).toHaveLife(20);
  });

  it("timing: after resolution the card is in the graveyard", () => {
    const game = FabTestEngine.start(
      {
        hero: blazeFiremind,
        hand: [aetherWildfireRed],
        resourcePoints: 2,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, life: 20, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Blaze = game.as(blazeFiremind);

    Blaze.play(aetherWildfireRed, { target: game.as(dash).id });
    game.passBoth();

    expectFabCard(Blaze, aetherWildfireRed).toBeIn("graveyard");
  });
});
