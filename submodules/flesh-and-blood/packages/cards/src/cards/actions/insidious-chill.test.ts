import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { lexi } from "../heroes/lexi.ts";
import { dash } from "../heroes/dash.ts";
import { deathDealer } from "../weapons/death-dealer.ts";
import { blizzardBoltRed } from "./blizzard-bolt.ts";
import { weaveIceRed } from "./weave-ice.ts";
import { nimbleStrikeRed } from "./nimble-strike.ts";
import { brutalAssaultBlue } from "../shared/test-recipients.ts";
import { pulseOfIsenloftBlue } from "../defense-reactions/pulse-of-isenloft.ts";
import { strengthOfSequoiaRed } from "./strength-of-sequoia.ts";
import { insidiousChillBlue } from "./insidious-chill.ts";

describe("Insidious Chill (UPR140) AAA", () => {
  it.each([
    { self: false, pay: false },
    { self: false, pay: true },
    { self: true, pay: false },
    { self: true, pay: true },
  ])(
    "the chosen hero decides whether to pay before defense (self=$self, pay=$pay)",
    ({ self, pay }) => {
      const game = FabTestEngine.start(
        {
          hero: lexi,
          weapon1: [deathDealer],
          arsenal: [blizzardBoltRed],
          hand: [insidiousChillBlue, weaveIceRed, nimbleStrikeRed],
          resourcePoints: 6,
          actionPoints: 2,
          deck: 4,
        },
        { hero: dash, hand: [nimbleStrikeRed, brutalAssaultBlue], resourcePoints: 2, deck: 4 },
        FAB_MANUAL_HARNESS,
      );
      const Lexi = game.as(lexi);
      const Dash = game.as(dash);
      Lexi.play(insidiousChillBlue);
      game.passBoth();
      expectFabCard(Lexi, insidiousChillBlue).toHaveCounters(3, "frost");
      game.playInstance(
        Lexi.id,
        Lexi.ref(blizzardBoltRed).instanceId,
        { from: "arsenal", fuse: true, fuseCards: [weaveIceRed] },
        "explicit",
      );
      const chosen = self ? Lexi : Dash;
      Lexi.targetRequired(chosen);
      game.passBoth();
      chosen.chooseBoolean(pay);
      if (!pay) chosen.targetRequired(nimbleStrikeRed);
      game.helpers.resolveUntilIdle({ entityTargets: "minimum", optionalBoolean: false });
      expectFabCard(Lexi, insidiousChillBlue).toHaveCounters(2, "frost");
      expectFabCard(chosen, nimbleStrikeRed).toBeIn(pay ? "hand" : "graveyard");
      expectFabPlayer(Dash).toHaveResourceCount(!self && pay ? 0 : 2);
      expectFabPlayer(Dash).toHaveHandCount(!self && !pay ? 1 : 2);
      expectFabPlayer(Lexi).toHaveHandCount(self && !pay ? 1 : 2);
      expectFabPlayer(Lexi).toHaveResourceCount(self && pay ? 0 : 2);
    },
  );

  it("can pay from a pitch before the fused attack reaches defense", () => {
    const game = FabTestEngine.start(
      {
        hero: lexi,
        weapon1: [deathDealer],
        arsenal: [blizzardBoltRed],
        arena: [{ card: insidiousChillBlue, state: { namedCounters: { frost: 2 } } }],
        hand: [weaveIceRed],
        resourcePoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [brutalAssaultBlue], resourcePoints: 0, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Lexi = game.as(lexi);
    const Dash = game.as(dash);
    game.playInstance(
      Lexi.id,
      Lexi.ref(blizzardBoltRed).instanceId,
      { from: "arsenal", fuse: true, fuseCards: [weaveIceRed] },
      "explicit",
    );
    Lexi.targetRequired(Dash);
    game.passBoth();
    Dash.chooseBoolean(true);
    game.helpers.resolveUntilIdle({ paymentCanonicalId: brutalAssaultBlue.canonicalId });
    expectFabCard(Dash, brutalAssaultBlue).toBeIn("pitch");
    expectFabPlayer(Dash).toHaveResourceCount(1);
    expectFabCard(Lexi, insidiousChillBlue).toHaveCounters(1, "frost");
  });
  it("Earth Fusion revealing a card with both Earth and Ice does not trigger Ice Fusion", () => {
    const game = FabTestEngine.start(
      {
        hero: lexi,
        arena: [{ card: insidiousChillBlue, state: { namedCounters: { frost: 3 } } }],
        hand: [strengthOfSequoiaRed, pulseOfIsenloftBlue],
        resourcePoints: 4,
        deck: 6,
      },
      { hero: dash, hand: [nimbleStrikeRed], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Lexi = game.as(lexi);
    Lexi.play(strengthOfSequoiaRed, { fuse: true, fuseCards: [pulseOfIsenloftBlue] });
    game.helpers.resolveUntilIdle({
      entityTargets: "minimum",
      optionalBoolean: false,
      ordering: "listed",
    });
    expectFabCard(Lexi, insidiousChillBlue).toHaveCounters(3, "frost");
    expectFabPlayer(game.as(dash)).toHaveHandCount(1);
  });

  it("timing: removing the last frost counter destroys Insidious Chill", () => {
    const game = FabTestEngine.start(
      {
        hero: lexi,
        weapon1: [deathDealer],
        arsenal: [blizzardBoltRed],
        arena: [{ card: insidiousChillBlue, state: { namedCounters: { frost: 1 } } }],
        hand: [weaveIceRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 4,
      },
      { hero: dash, hand: [nimbleStrikeRed], resourcePoints: 0, life: 20, deck: 4 },
      FAB_MANUAL_HARNESS,
    );
    const Lexi = game.as(lexi);

    game.playInstance(
      Lexi.id,
      Lexi.ref(blizzardBoltRed).instanceId,
      { from: "arsenal", fuse: true, fuseCards: [weaveIceRed] },
      "explicit",
    );
    Lexi.targetRequired(game.as(dash));
    game.helpers.resolveUntilIdle({ optionalBoolean: false, entityTargets: "minimum" });

    expectFabCard(Lexi, insidiousChillBlue).toBeIn("graveyard");
    expectFabCard(game.as(dash), nimbleStrikeRed).toBeIn("graveyard");
  });
});
