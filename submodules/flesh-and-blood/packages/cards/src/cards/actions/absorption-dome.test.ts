import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { batterToAPulpRed } from "./batter-to-a-pulp.ts";
import { bravo } from "../heroes/bravo.ts";
import { azalea } from "../heroes/azalea.ts";
import { dash } from "../heroes/dash.ts";
import { zapRed } from "./zap.ts";
import { underLoopBlue } from "./under-loop.ts";
import { absorptionDomeYellow } from "./absorption-dome.ts";

/**
 * Absorption Dome Yellow (CRU104) — Mechanologist Item.
 *
 * Printed: Absorption Dome enters the arena with steam counters on it
 * equal to the number of times you have boosted this turn.
 * If your hero would be dealt damage, remove that many steam counters from
 * Absorption Dome instead, then prevent damage equal to the number of steam
 * counters removed this way.
 * When Absorption Dome has no steam counters on it, destroy it.
 */

describe("Absorption Dome (CRU104) AAA", () => {
  it("one boost prevents one of three damage and spends the last counter", () => {
    const game = FabTestEngine.start(
      {
        hero: dash,
        hand: [underLoopBlue, absorptionDomeYellow],
        resourcePoints: 2,
        actionPoints: 2,
        deck: 6,
      },
      { hero: azalea, hand: [zapRed], resourcePoints: 1, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    const Azalea = game.as(azalea);

    // Boosted swing: the optional boost cost banishes the deck top.
    Dash.play(underLoopBlue, { boost: true });
    game.advanceUntil({ stopAt: "defend" });
    Azalea.defendWith();
    game.helpers.resolveUntilIdle({ optionalBoolean: false });

    Dash.play(absorptionDomeYellow);
    game.helpers.resolveUntilIdle();
    expectFabCard(Dash, absorptionDomeYellow).toBeIn("arena");
    expectFabCard(Dash, absorptionDomeYellow).toHaveCounters(1, "steam");

    // Azalea's turn: Zap's 3 arcane should be prevented down to 2.
    Dash.endTurn();
    game.helpers.resolveUntilIdle({ entityTargets: "minimum" });
    Azalea.play(zapRed, { target: Dash.id });
    game.helpers.resolveUntilIdle();

    expectFabPlayer(Dash).toHaveLife(18);
    expectFabCard(Dash, absorptionDomeYellow).toBeIn("graveyard");
  });

  it("zero boosts leave no counters and destroy the Dome on entry", () => {
    const game = FabTestEngine.start(
      {
        hero: dash,
        hand: [absorptionDomeYellow],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: azalea, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);

    Dash.play(absorptionDomeYellow);
    game.helpers.resolveUntilIdle();

    expectFabCard(Dash, absorptionDomeYellow).toBeIn("graveyard");
  });

  it("spends only as many counters as the incoming damage", () => {
    const game = FabTestEngine.start(
      { hero: azalea, hand: [zapRed], resourcePoints: 1, actionPoints: 1, deck: 6 },
      {
        hero: dash,
        arena: [{ card: absorptionDomeYellow, state: { namedCounters: { steam: 4 } } }],
        hand: [],
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    game.as(azalea).play(zapRed, { target: Dash.id });
    game.untilIdle();
    expectFabPlayer(Dash).toHaveLife(20);
    expectFabCard(Dash, absorptionDomeYellow).toBeIn("arena").toHaveCounters(1, "steam");
  });
  it("counts boosts across two closed combat chains in a turn", () => {
    const game = FabTestEngine.start(
      {
        hero: dash,
        hand: [underLoopBlue, underLoopBlue, absorptionDomeYellow],
        resourcePoints: 4,
        actionPoints: 3,
        deck: 8,
      },
      { hero: azalea, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    for (let i = 0; i < 2; i++) {
      Dash.play(underLoopBlue, { boost: true });
      game.closeCombat({ optionals: "decline" });
    }
    Dash.play(absorptionDomeYellow);
    game.untilIdle();
    expectFabCard(Dash, absorptionDomeYellow).toBeIn("arena").toHaveCounters(2, "steam");
  });

  it("still removes counters when the damage cannot be prevented (CR 6.4.10h)", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [batterToAPulpRed], resourcePoints: 6, actionPoints: 1, deck: 6 },
      {
        hero: dash,
        life: 20,
        arena: [{ card: absorptionDomeYellow, state: { namedCounters: { steam: 2 } } }],
        hand: [],
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    game.as(bravo).attackWith(batterToAPulpRed);
    game.helpers.resolveUntilIdle({ optionalBoolean: true, entityTargets: "minimum" });
    expectFabPlayer(Dash).toHaveLife(10);
    expectFabCard(Dash, absorptionDomeYellow).toBeIn("graveyard");
  });
});
