import { describe, expect, it } from "vitest";
import {
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { briar } from "../shared/test-recipients.ts";
import { channelMountHeroicRed } from "./channel-mount-heroic.ts";
import { lightningSurgeRed } from "./lightning-surge.ts";
import { strengthOfSequoiaRed } from "./strength-of-sequoia.ts";
import { snatchRed } from "./snatch.ts";
import { pulseOfCandleholdYellow } from "./pulse-of-candlehold.ts";

/**
 * Pulse of Candlehold (ELE113) — Earth Lightning Action, cost 0, 3{d},
 * Legendary, go again.
 *
 * Printed: "Put up to 2 target Earth, Lightning and/or Elemental action
 * cards from your graveyard on top of your deck. Banish Pulse of Candlehold.
 * Go again"
 *
 */

describe("Pulse of Candlehold (ELE113) AAA", () => {
  it.each([
    { left: channelMountHeroicRed, right: lightningSurgeRed },
    { left: lightningSurgeRed, right: strengthOfSequoiaRed },
  ])("declares two targets including $left.slug before passing priority", ({ left, right }) => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        hand: [pulseOfCandleholdYellow],
        graveyard: [snatchRed, left, right],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);
    Briar.exec({
      move: "begin-play",
      payload: { instanceId: Briar.findCardInZone("hand", pulseOfCandleholdYellow) },
    });
    const choice = Briar.expectDecision("entity-target");
    expect(choice.min).toBe(0);
    expect(choice.max).toBe(2);
    Briar.target(left, right);
    game.untilIdle({ ordering: "listed" });
    expect(Briar.zone("deck").slice(-2).sort()).toEqual(
      [left.canonicalId, right.canonicalId].sort(),
    );
    expectFabCard(Briar, snatchRed).toBeIn("graveyard");
    expectFabCard(Briar, pulseOfCandleholdYellow).toBeBanished();
    expectFabPlayer(Briar).toHaveAP(1);
  });

  it("boundary: an empty graveyard still banishes Pulse", () => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        hand: [pulseOfCandleholdYellow],
        graveyard: [],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);

    Briar.play(pulseOfCandleholdYellow);
    game.helpers.resolveUntilIdle({ optionalBoolean: false, entityTargets: "minimum" });

    expectFabCard(Briar, pulseOfCandleholdYellow).toBeBanished();
  });

  it("boundary: a Generic action in graveyard is not returned", () => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        hand: [pulseOfCandleholdYellow],
        graveyard: [snatchRed],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);

    Briar.play(pulseOfCandleholdYellow);
    game.helpers.resolveUntilIdle({ optionalBoolean: false, entityTargets: "minimum" });

    expectFabCard(Briar, snatchRed).toBeIn("graveyard");
    expectFabCard(Briar, pulseOfCandleholdYellow).toBeBanished();
  });
});
