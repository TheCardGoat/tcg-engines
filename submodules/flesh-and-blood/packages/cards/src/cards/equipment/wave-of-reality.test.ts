import { describe, it } from "vitest";
import {
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { chane } from "../heroes/chane.ts";
import { dash } from "../heroes/dash.ts";
import { arcanicCrackleBlue } from "../actions/arcanic-crackle.ts";
import { snatchRed } from "../actions/snatch.ts";
import { nimblismBlue } from "../actions/nimblism.ts";
import { waveOfReality } from "./wave-of-reality.ts";

/**
 * Wave of Reality (DYN214) — Illusionist Equipment - Arms, ward(1).
 * Printed: "When Wave of Reality is destroyed, create a Spectral Shield
 * token."
 * CR 8.3.20 applies to both arcane and physical damage.
 */

describe("Wave of Reality (DYN214) AAA", () => {
  it("the shield from preventing arcane damage can stop the later physical damage", () => {
    const game = FabTestEngine.start(
      { hero: chane, hand: [arcanicCrackleBlue], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], arms: [waveOfReality], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Chane = game.as(chane);

    Chane.playAttack(arcanicCrackleBlue, { stopAt: "on-attack" });
    Chane.target(game.as(dash));
    game.advanceUntil({ stopAt: "defend", ordering: "listed" });
    expectFabCard(game.as(dash), waveOfReality).toBeIn("graveyard");
    expectFabPlayer(game.as(dash)).toHaveTokenCount("spectral-shield", 1);
    game.helpers.resolveRestOfCombat();
    expectFabPlayer(game.as(dash)).toHaveTokenCount("spectral-shield", 0);
    expectFabPlayer(game.as(dash)).toHaveLife(20);
  });

  it("Ward prevents one physical damage. The new shield cannot prevent that same packet", () => {
    const game = FabTestEngine.start(
      { hero: chane, hand: [snatchRed], resourcePoints: 1, actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], arms: [waveOfReality], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Chane = game.as(chane);

    Chane.playAttack(snatchRed);
    game.helpers.resolveRestOfCombat();

    expectFabPlayer(game.as(dash)).toHaveLife(17);
    expectFabCard(game.as(dash), waveOfReality).toBeIn("graveyard");
    expectFabPlayer(game.as(dash)).toHaveTokenCount("spectral-shield", 1);
  });

  it("blocking the physical attack leaves the new shield in play", () => {
    const game = FabTestEngine.start(
      { hero: chane, hand: [arcanicCrackleBlue], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [nimblismBlue], arms: [waveOfReality], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Chane = game.as(chane);

    Chane.playAttack(arcanicCrackleBlue, { stopAt: "on-attack" });
    Chane.target(game.as(dash));
    game.advanceUntil({ stopAt: "defend", optionals: "accept" });
    game.as(dash).defendWith([nimblismBlue]);
    game.helpers.resolveRestOfCombat();

    expectFabCard(game.as(dash), waveOfReality).toBeIn("graveyard");
    expectFabPlayer(game.as(dash)).toHaveTokenCount("spectral-shield", 1);
    expectFabPlayer(game.as(dash)).toHaveLife(20);
  });
});
