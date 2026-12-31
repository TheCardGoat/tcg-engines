import { describe, expect, it } from "vitest";
import { FabTestEngine, expectFabPlayer } from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { oldhimGrandfatherOfEternity } from "../heroes/oldhim-grandfather-of-eternity.ts";
import { winterSBiteBlue } from "../actions/winter-s-bite.ts";
import { brutalAssaultBlue } from "../actions/brutal-assault.ts";
import { winterSWail } from "./winter-s-wail.ts";

/**
 * Weapon behavior acceptance test — Winter's Wail (ELE003).
 *
 * AAA trio:
 * - Happy: 3{r} attack with base power 4
 * - Boundary: base power is 4 with no modifiers
 * - Timing: once per turn
 *
 * Hero: Oldhim Grandfather of Eternity (ELE001) — Elemental/Guardian
 * FLUENT API ONLY.
 */

const manual = { autoPassPriority: false, autoPitch: false, pitchStack: "manual" } as const;

describe("Winter's Wail (ELE003) AAA", () => {
  it.each([
    { pitch: winterSBiteBlue, blocks: false, tokens: 1 },
    { pitch: brutalAssaultBlue, blocks: false, tokens: 0 },
    { pitch: winterSBiteBlue, blocks: true, tokens: 0 },
  ])(
    "pitches $pitch.slug and creates $tokens Frostbite with full block $blocks",
    ({ pitch, blocks, tokens }) => {
      const game = FabTestEngine.start(
        {
          hero: oldhimGrandfatherOfEternity,
          hand: [pitch],
          weapon1: [winterSWail],
          actionPoints: 1,
          deck: 6,
        },
        {
          hero: dash,
          hand: blocks ? [brutalAssaultBlue, brutalAssaultBlue] : [],
          life: 20,
          deck: 6,
        },
        manual,
      );
      const Oldhim = game.as(oldhimGrandfatherOfEternity);
      const Dash = game.as(dash);
      Oldhim.activate(winterSWail);
      Oldhim.pitchFirst();
      game.advanceCombatTo("defend");
      if (blocks) Dash.defendWith([brutalAssaultBlue, brutalAssaultBlue]);
      game.closeCombat();
      expect(Oldhim.zone("pitch")).toContain(pitch.canonicalId);
      expectFabPlayer(Dash).toHaveLife(blocks ? 20 : 16);
      expectFabPlayer(Dash).toHaveTokenCount("frostbite", tokens);
      expectFabPlayer(Oldhim).toHaveTokenCount("frostbite", 0);
    },
  );

  // ── Happy path ────────────────────────────────────────────────────────────

  it("happy: activate costs 3 resources, opens combat with power 4", () => {
    const game = FabTestEngine.start(
      {
        hero: oldhimGrandfatherOfEternity,
        weapon1: [winterSWail],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, deck: 6 },
      manual,
    );

    game.as(oldhimGrandfatherOfEternity).activate(winterSWail);
    game.passBoth();

    expect(game.combat()?.open).toBe(true);
    expect(game.combat()?.activeLink?.attackPower).toBe(4);
  });

  it("happy: hit deals 4 damage to opposing hero", () => {
    const game = FabTestEngine.start(
      {
        hero: oldhimGrandfatherOfEternity,
        weapon1: [winterSWail],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, life: 20, deck: 6 },
      manual,
    );

    game.as(oldhimGrandfatherOfEternity).activate(winterSWail);
    game.helpers.resolveRestOfCombat();

    expectFabPlayer(game.as(dash)).toHaveLife(16); // 20 − 4
  });

  // ── Boundary ───────────────────────────────────────────────────────────────

  it("boundary: base power is 4 with no modifiers", () => {
    const game = FabTestEngine.start(
      {
        hero: oldhimGrandfatherOfEternity,
        weapon1: [winterSWail],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, deck: 6 },
      manual,
    );

    game.as(oldhimGrandfatherOfEternity).activate(winterSWail);
    game.passBoth();

    expect(game.combat()?.activeLink?.attackPower).toBe(4);
  });

  // ── Timing / interaction ───────────────────────────────────────────────────

  it("timing: once per turn — second activation is rejected", () => {
    const game = FabTestEngine.start(
      {
        hero: oldhimGrandfatherOfEternity,
        weapon1: [winterSWail],
        resourcePoints: 6,
        actionPoints: 2,
        deck: 6,
      },
      { hero: dash, deck: 6 },
      manual,
    );
    const Oldhim = game.as(oldhimGrandfatherOfEternity);

    Oldhim.activate(winterSWail);
    game.helpers.resolveRestOfCombat();

    Oldhim.expectActivationRejected(winterSWail);
  });
});
