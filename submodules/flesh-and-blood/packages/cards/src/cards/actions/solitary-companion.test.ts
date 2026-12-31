import { snatchRed } from "./snatch.ts";
import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { prism } from "../heroes/prism.ts";
import {
  solitaryCompanionRed,
  solitaryCompanionYellow,
  solitaryCompanionBlue,
} from "./solitary-companion.ts";

/**
 * Solitary Companion (MST149) — Illusionist Action Aura, cost 0.
 * Printed: When this enters the arena, if you control no other Illusionist
 * auras, create a Spectral Shield token. Ward 3.
 */

describe("Solitary Companion (MST149) AAA", () => {
  it.each([
    { card: solitaryCompanionRed, ward: 3 },
    { card: solitaryCompanionYellow, ward: 2 },
    { card: solitaryCompanionBlue, ward: 1 },
  ])("$card.slug prevents exactly $ward damage from a 4 power attack", ({ card, ward }) => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [snatchRed], actionPoints: 1, deck: 6 },
      { hero: prism, arena: [card], life: 20, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);
    game.as(dash).playAttack(snatchRed);
    game.closeCombat({ optionals: "decline" });
    game.untilIdle({ optionals: "decline" });
    expectFabPlayer(Prism).toHaveLife(16 + ward);
    expectFabCard(Prism, card).toBeIn("graveyard");
  });

  it("happy: entering the arena with no other Illusionist aura creates a Spectral Shield", () => {
    const game = FabTestEngine.start(
      {
        hero: prism,
        hand: [solitaryCompanionRed],
        resourcePoints: 0,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);

    Prism.play(solitaryCompanionRed);
    game.helpers.resolveUntilIdle();

    expectFabCard(Prism, solitaryCompanionRed).toBeIn("arena");
    expectFabPlayer(Prism).toHaveTokenCount("spectral-shield", 1);
  });

  it("boundary: controlling another Illusionist aura creates no Spectral Shield", () => {
    const game = FabTestEngine.start(
      {
        hero: prism,
        arena: [solitaryCompanionRed],
        hand: [solitaryCompanionRed],
        resourcePoints: 0,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);

    Prism.play(solitaryCompanionRed);
    game.helpers.resolveUntilIdle();

    expectFabPlayer(Prism).toHaveTokenCount("spectral-shield", 0);
  });

  it("boundary: the opponent receives none of the Spectral Shields", () => {
    const game = FabTestEngine.start(
      {
        hero: prism,
        hand: [solitaryCompanionRed],
        resourcePoints: 0,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );

    game.as(prism).play(solitaryCompanionRed);
    game.helpers.resolveUntilIdle();

    expectFabPlayer(game.as(dash)).toHaveTokenCount("spectral-shield", 0);
  });
});
