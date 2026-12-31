import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { bravo } from "../heroes/bravo.ts";
import { heroicPoseBlue, heroicPoseRed, heroicPoseYellow } from "../actions/heroic-pose.ts";
import { lionclawMaul } from "./lionclaw-maul.ts";

/**
 * Lionclaw Maul (OMN247) — Reviled Guardian 1H Hammer Axe.
 *
 * Printed: Action - {r}{r}, {t}: Attack
 * If this has {p} greater than its base, it gets +1{p}.
 * When this hits a hero, the crowd boos you.
 */

describe("Lionclaw Maul (OMN247) AAA", () => {
  it("stays at base power on an unmodified attack", () => {
    const game = FabTestEngine.start(
      { hero: bravo, weapon1: [lionclawMaul], resourcePoints: 2, actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    game.as(bravo).activateAttack(lionclawMaul);
    game.advanceCombatTo("defend");
    expect(game.combat()?.activeLink?.attackPower).toBe(1);
  });

  it.each([
    { pose: heroicPoseBlue, expected: 3 },
    { pose: heroicPoseYellow, expected: 4 },
    { pose: heroicPoseRed, expected: 5 },
  ])(
    "gets an extra point after $pose.slug raises its power and boos on hit",
    ({ pose, expected }) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          weapon1: [lionclawMaul],
          hand: [pose],
          resourcePoints: 3,
          actionPoints: 2,
          deck: 6,
        },
        { hero: dash, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);

      Bravo.play(pose); // +1{p} to the next attack this turn
      game.helpers.resolveUntilIdle();
      Bravo.activateAttack(lionclawMaul);
      game.advanceUntil({ stopAt: "defend" });
      const power = game.combat()?.activeLink?.attackPower ?? 0;
      expect(power).toBe(expected);
      Dash.defendWith();
      game.helpers.resolveUntilIdle();

      expect(Dash.life()).toBe(20 - power);
      expectFabPlayer(Bravo).toHaveCrowdBooedThisTurn();
    },
  );
});
