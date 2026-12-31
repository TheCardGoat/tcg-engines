import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  expectFabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { zuul } from "./zuul.ts";
import { dash } from "../heroes/dash.ts";
import { deathbeatBludgeon } from "../weapons/deathbeat-bludgeon.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";

describe("Zuul (MPB005) AAA", () => {
  it.each([1, 2])(
    "grants go again at six power and unlocks Might only on a club hit, counters %i",
    (powerCounterTotal) => {
      const game = FabTestEngine.start(
        {
          hero: zuul,
          weapon1: [{ card: deathbeatBludgeon, state: { powerCounterTotal } }],
          deck: 6,
          hand: [],
          actionPoints: 1,
          resourcePoints: 2,
        },
        { hero: dash, life: 20, deck: 6, hand: [] },
        FAB_MANUAL_HARNESS,
      );
      const Zuul = game.as(zuul);
      Zuul.expectActivationRejected(zuul);
      Zuul.activateAttack(deathbeatBludgeon);
      game.closeCombat();
      expectFabPlayer(game.as(dash)).toHaveLife(16 - powerCounterTotal);
      expectFabPlayer(Zuul).toHaveAP(powerCounterTotal === 2 ? 1 : 0);
      Zuul.activate(zuul);
      game.untilIdle();
      expectFabToken(game, "might").toHaveCount(1);
      expectFabCard(Zuul, zuul).toBeTapped();
    },
  );
  it("an attack action hit is not a club hit", () => {
    const game = FabTestEngine.start(
      { hero: zuul, hand: [woundingBlowRed], deck: 6, actionPoints: 1 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Zuul = game.as(zuul);
    Zuul.playAttack(woundingBlowRed);
    game.closeCombat();
    Zuul.expectActivationRejected(zuul);
    expectFabToken(game, "might").toHaveCount(0);
  });
});
