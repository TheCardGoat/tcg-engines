import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  expectFabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { zuulClubcaste } from "./zuul-clubcaste.ts";
import { dash } from "../heroes/dash.ts";
import { deathbeatBludgeon } from "../weapons/deathbeat-bludgeon.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";

describe("Zuul, Clubcaste (MPB004) AAA", () => {
  it.each([1, 2])(
    "grants go again at six power and unlocks Might only on a club hit, counters %i",
    (powerCounterTotal) => {
      const game = FabTestEngine.start(
        {
          hero: zuulClubcaste,
          weapon1: [{ card: deathbeatBludgeon, state: { powerCounterTotal } }],
          deck: 6,
          hand: [],
          actionPoints: 1,
          resourcePoints: 2,
        },
        { hero: dash, life: 20, deck: 6, hand: [] },
        FAB_MANUAL_HARNESS,
      );
      const Zuul = game.as(zuulClubcaste);
      Zuul.expectActivationRejected(zuulClubcaste);
      Zuul.activateAttack(deathbeatBludgeon);
      game.closeCombat();
      expectFabPlayer(game.as(dash)).toHaveLife(16 - powerCounterTotal);
      expectFabPlayer(Zuul).toHaveAP(powerCounterTotal === 2 ? 1 : 0);
      Zuul.activate(zuulClubcaste);
      game.untilIdle();
      expectFabToken(game, "might").toHaveCount(1);
      expectFabCard(Zuul, zuulClubcaste).toBeTapped();
    },
  );
  it("an attack action hit is not a club hit", () => {
    const game = FabTestEngine.start(
      { hero: zuulClubcaste, hand: [woundingBlowRed], deck: 6, actionPoints: 1 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Zuul = game.as(zuulClubcaste);
    Zuul.playAttack(woundingBlowRed);
    game.closeCombat();
    Zuul.expectActivationRejected(zuulClubcaste);
    expectFabToken(game, "might").toHaveCount(0);
  });
});
