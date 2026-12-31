import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { zapRed } from "./zap.ts";
import { dash } from "../heroes/dash.ts";
import { briar } from "../heroes/briar.ts";
import { kano } from "../heroes/kano.ts";
import { waningMoon } from "../weapons/waning-moon.ts";
import { flickerWispYellow } from "./flicker-wisp.ts";
import { weaveLightningRed } from "./weave-lightning.ts";

/**
 * Flicker Wisp Yellow (ELE065) — Elemental Runeblade Action. Go again.
 *
 * Printed: Lightning Fusion
 * If Flicker Wisp was fused, until end of turn, action card effects you
 * control that deal arcane damage, instead deal that much arcane damage
 * plus 1.
 * Deal 1 arcane damage to target hero.
 */

describe("Flicker Wisp (ELE065) AAA", () => {
  it("fusing increases its own damage and every later arcane action of the same turn", () => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        hand: [flickerWispYellow, weaveLightningRed, zapRed],
        resourcePoints: 1,
        actionPoints: 2,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);
    const Dash = game.as(dash);

    Briar.play(flickerWispYellow, { fuse: true, fuseCards: [weaveLightningRed], target: Dash.id });
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Dash).toHaveLife(18); // 20 - (1 + 1)

    Briar.play(zapRed, { target: Dash.id });
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Dash).toHaveLife(14);
  });

  it("does not increase a weapon ability", () => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        weapon1: [waningMoon],
        hand: [flickerWispYellow, weaveLightningRed],
        resourcePoints: 3,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);
    const Dash = game.as(dash);
    Briar.play(flickerWispYellow, { fuse: true, fuseCards: [weaveLightningRed], target: Dash.id });
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Dash).toHaveLife(18);
    Briar.activate(waningMoon);
    Briar.target(Dash);
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Dash).toHaveLife(16);
  });

  it("does not increase a responding action played by the opponent", () => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        hand: [flickerWispYellow, weaveLightningRed, zapRed],
        resourcePoints: 1,
        deck: 6,
      },
      { hero: kano, hand: [], resourcePoints: 3, deck: [zapRed] },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);
    const Kano = game.as(kano);
    Briar.play(flickerWispYellow, { fuse: true, fuseCards: [weaveLightningRed], target: Kano.id });
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Kano).toHaveLife(13);
    Briar.play(zapRed, { target: Kano.id });
    game.helpers.passPriorityTo(Kano);
    Kano.activate(kano);
    game.passBoth();
    Kano.chooseBoolean(true);
    Kano.chooseBoolean(true);
    game.helpers.passPriorityTo(Kano);
    Kano.play(zapRed, { from: "banished", target: Briar.id });
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Briar).toHaveLife(17);
    expectFabPlayer(Kano).toHaveLife(9);
  });

  it("does not apply on the next turn of its controller", () => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        hand: [flickerWispYellow, weaveLightningRed, zapRed],
        resourcePoints: 1,
        deck: 10,
      },
      { hero: dash, hand: [], deck: 10 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);
    const Dash = game.as(dash);
    Briar.play(flickerWispYellow, { fuse: true, fuseCards: [weaveLightningRed], target: Dash.id });
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Dash).toHaveLife(18);
    Briar.endTurn();
    game.helpers.resolveUntilIdle();
    Dash.endTurn();
    game.helpers.resolveUntilIdle();
    Briar.play(zapRed, { target: Dash.id });
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Dash).toHaveLife(15);
  });

  it("boundary: unfused, the ping stays printed", () => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        hand: [flickerWispYellow],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);
    const Dash = game.as(dash);

    Briar.play(flickerWispYellow, { target: Dash.id });
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Dash).toHaveLife(19); // 20 - 1
  });
});
