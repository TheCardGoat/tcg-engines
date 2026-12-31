import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { morbidShears } from "./morbid-shears.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";
import { snatchRed } from "../actions/snatch.ts";
import { nimblismBlue } from "../actions/nimblism.ts";
import { sinkBelowRed } from "../defense-reactions/sink-below.ts";
import { nullruneHood } from "../equipment/nullrune-hood.ts";

describe("Morbid Shears (LSS026) AAA", () => {
  it.each([1, 2, 3])(
    "cuts %i without identifying hidden cards, then mills the new top",
    (count) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          weapon1: [morbidShears],
          hand: [],
          resourcePoints: 3,
          deck: [snatchRed, nimblismBlue, woundingBlowRed, sinkBelowRed],
        },
        { hero: dash, hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const before = Bravo.zone("deck");
      Bravo.activate(morbidShears);
      game.advanceToDecision(Bravo, "effect-resolution");
      Bravo.choose(String(count));
      game.untilIdle();
      const cut = [...before.slice(-count), ...before.slice(0, -count)];
      expect(Bravo.zone("graveyard")).toEqual([cut.pop()]);
      expect(Bravo.zone("deck")).toEqual(cut);
      expectFabCard(Bravo, morbidShears).toBeTapped();
      expectFabPlayer(Bravo).toHaveResourceCount(0);
      game.helpers.expectLog("flesh-and-blood.cut", { playerId: Bravo.id });
      game.helpers.expectNoPublicLog("flesh-and-blood.look");
      game.helpers.expectNoPublicLog("flesh-and-blood.opt");
      game.helpers.expectNoPublicLog("flesh-and-blood.opt.cards");
    },
  );
  it.each([0, 1, 2])("continues after an impossible or forced cut with %i cards", (size) => {
    const deck = [snatchRed, sinkBelowRed].slice(0, size);
    const game = FabTestEngine.start(
      { hero: bravo, weapon1: [morbidShears], hand: [], resourcePoints: 3, deck },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.activate(morbidShears);
    game.untilIdle();
    if (size === 2) game.helpers.expectLog("flesh-and-blood.cut", { playerId: Bravo.id });
    else game.helpers.expectNoPublicLog("flesh-and-blood.cut");
    expect(Bravo.zone("deck")).toEqual(size === 2 ? [sinkBelowRed.canonicalId] : []);
    expect(Bravo.zone("graveyard")).toEqual(size ? [snatchRed.canonicalId] : []);
  });
  it.each([
    [true, "accept", true],
    [true, "decline", false],
    [false, "accept", false],
  ] as const)(
    "first hit must actually untap the Shears (tapped=%s, %s)",
    (tapped, optionals, destroyed) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          weapon1: [{ card: morbidShears, state: { tapped } }],
          hand: [woundingBlowRed],
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, head: [nullruneHood], hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      Bravo.playAttack(woundingBlowRed);
      game.closeCombat({ optionals, entityTargets: "maximum" });
      expectFabCard(game.as(dash), nullruneHood).toBeIn(destroyed ? "graveyard" : "head");
      if (tapped) expectFabCard(Bravo, morbidShears).toBeTapped();
      else expectFabCard(Bravo, morbidShears).toBeReady();
    },
  );
  it("cannot use a later hit after declining the first", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        weapon1: [{ card: morbidShears, state: { tapped: true } }],
        hand: [woundingBlowRed, woundingBlowRed],
        actionPoints: 2,
        deck: 6,
      },
      { hero: dash, head: [nullruneHood], hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.playAttack(woundingBlowRed);
    game.closeCombat({ optionals: "decline" });
    Bravo.playAttack(woundingBlowRed);
    game.closeCombat({ optionals: "accept", entityTargets: "maximum" });
    expectFabCard(game.as(dash), nullruneHood).toBeIn("head");
  });
});
