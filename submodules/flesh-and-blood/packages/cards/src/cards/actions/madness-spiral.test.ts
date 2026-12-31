import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { madnessSpiralBlue } from "./madness-spiral.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { zeroToSixtyRed } from "../actions/zero-to-sixty.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Madness Spiral (AMG023) AAA", () => {
  it.each([
    [true, snatchRed],
    [true, madnessSpiralBlue],
    [false, snatchRed],
  ] as const)(
    "replaces only the banish from boosting, boost = %s, opposing card = %s",
    (boost, other) => {
      const game = FabTestEngine.start(
        {
          hero: dash,
          hand: [zeroToSixtyRed],
          deck: 6,
          deckTop: [madnessSpiralBlue],
          actionPoints: 1,
        },
        { hero: bravo, life: 20, hand: [], deck: 6, deckTop: [other] },
        FAB_MANUAL_HARNESS,
      );
      const Dash = game.as(dash);
      const Bravo = game.as(bravo);
      Dash.playAttack(zeroToSixtyRed, { boost });
      game.closeCombat();
      expect(Dash.zone("banished")).toEqual(boost ? [madnessSpiralBlue.canonicalId] : []);
      expect(Bravo.zone("banished")).toEqual(boost ? [other.canonicalId] : []);
      expectFabPlayer(Bravo).toHaveLife(16);
      expectFabPlayer(Dash).toHaveAP(boost ? 1 : 0);
    },
  );
  it("can itself be played and boosted without automatically banishing from the other deck", () => {
    const game = FabTestEngine.start(
      {
        hero: dash,
        hand: [madnessSpiralBlue],
        deck: 6,
        deckTop: [zeroToSixtyRed],
        resourcePoints: 2,
        actionPoints: 1,
      },
      { hero: bravo, life: 20, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    Dash.playAttack(madnessSpiralBlue, { boost: true });
    game.closeCombat();
    expect(game.as(bravo).zone("banished")).toHaveLength(0);
    expectFabPlayer(game.as(bravo)).toHaveLife(16);
    expectFabPlayer(Dash).toHaveAP(1);
  });
});
