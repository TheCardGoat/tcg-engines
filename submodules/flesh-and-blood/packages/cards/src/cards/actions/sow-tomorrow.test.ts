import { describe, expect, it } from "vitest";
import {
  expectFabCard,
  expectFabPlayer,
  expectFabUnplayable,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { earthloreSurgeRed } from "./earthlore-surge.ts";
import { dash } from "../heroes/dash.ts";
import { briar } from "../shared/test-recipients.ts";
import { weaveEarthRed } from "./weave-earth.ts";
import { summerwoodShelterRed } from "../instants/summerwood-shelter.ts";
import { snatchRed } from "./snatch.ts";
import { sowTomorrowRed, sowTomorrowYellow, sowTomorrowBlue } from "./sow-tomorrow.ts";

describe("Sow Tomorrow family AAA", () => {
  it.each([
    { card: sowTomorrowRed, target: weaveEarthRed, legal: true },
    { card: sowTomorrowYellow, target: weaveEarthRed, legal: false },
    { card: sowTomorrowYellow, target: sowTomorrowRed, legal: true },
    { card: sowTomorrowBlue, target: sowTomorrowRed, legal: false },
    { card: sowTomorrowBlue, target: earthloreSurgeRed, legal: true },
  ])(
    "$card.slug checks the cost of the Earth action $target.slug before play",
    ({ card, target, legal }) => {
      const game = FabTestEngine.start(
        {
          hero: briar,
          hand: [card],
          graveyard: [target],
          actionPoints: 1,
          resourcePoints: 1,
          deck: 6,
        },
        { hero: dash, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Briar = game.as(briar);
      if (!legal) {
        expectFabUnplayable(() => Briar.play(card));
        expectFabCard(Briar, card).toBeIn("hand");
        expectFabCard(Briar, target).toBeIn("graveyard");
        expectFabPlayer(Briar).toHaveResourceCount(1);
        return;
      }
      Briar.play(card);
      game.helpers.resolveUntilIdle({ entityTargetCanonicalId: target.canonicalId });
      expect(Briar.zone("deck")[0]).toBe(target.canonicalId);
      expectFabCard(Briar, card).toBeBanished();
    },
  );

  it("boundary: with no Earth/Elemental action in graveyard it is unplayable", () => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        hand: [sowTomorrowRed],
        graveyard: [snatchRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);

    expectFabUnplayable(() => Briar.play(sowTomorrowRed));
    expectFabCard(Briar, sowTomorrowRed).toBeIn("hand");
  });

  it("boundary: an Earth Instant is not an Earth action card", () => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        hand: [sowTomorrowRed],
        graveyard: [summerwoodShelterRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);

    expectFabUnplayable(() => Briar.play(sowTomorrowRed));
    expectFabCard(Briar, summerwoodShelterRed).toBeIn("graveyard");
  });

  it("timing: go again refunds the action point", () => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        hand: [sowTomorrowRed],
        graveyard: [weaveEarthRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);

    Briar.play(sowTomorrowRed);
    game.helpers.resolveUntilIdle({
      entityTargetCanonicalId: weaveEarthRed.canonicalId,
    });

    expectFabPlayer(Briar).toHaveAP(1);
  });
});
