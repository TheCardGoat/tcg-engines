import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { cogwerxDuelingPistol } from "./cogwerx-dueling-pistol.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";

describe("Cogwerx Dueling Pistol (OBK136) AAA", () => {
  it("fires by tapping and removing exactly one steam counter", () => {
    const game = FabTestEngine.start(
      {
        hero: dash,
        weapon1: [{ card: cogwerxDuelingPistol, state: { steamCounters: 1 } }],
        actionPoints: 1,
        hand: [],
        deck: 6,
      },
      { hero: bravo, life: 20, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    Dash.activateAttack(cogwerxDuelingPistol);
    game.closeCombat();
    expectFabCard(Dash, cogwerxDuelingPistol).toBeTapped().toHaveCounters(0, "steam");
    expectFabPlayer(game.as(bravo)).toHaveLife(18);
    expectFabPlayer(Dash).toHaveAP(0);
  });
  it.each([0, 1])("pays and taps to load only an empty pistol, steam = %i", (steamCounters) => {
    const game = FabTestEngine.start(
      {
        hero: dash,
        weapon1: [{ card: cogwerxDuelingPistol, state: { steamCounters } }],
        actionPoints: 1,
        resourcePoints: 1,
        hand: [],
        deck: 6,
      },
      { hero: bravo, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    if (!steamCounters)
      Dash.expectActivationRejected(
        cogwerxDuelingPistol,
        cogwerxDuelingPistol.canonicalId + ":fire",
      );
    Dash.activate(cogwerxDuelingPistol, {
      abilityId: cogwerxDuelingPistol.canonicalId + ":reload",
    });
    game.untilIdle();
    expectFabCard(Dash, cogwerxDuelingPistol).toBeTapped().toHaveCounters(1, "steam");
    expectFabPlayer(Dash).toHaveAP(1).toHaveResourceCount(0);
    Dash.expectActivationRejected(cogwerxDuelingPistol, cogwerxDuelingPistol.canonicalId + ":fire");
  });
});
