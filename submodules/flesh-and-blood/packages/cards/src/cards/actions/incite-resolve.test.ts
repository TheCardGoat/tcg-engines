import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { inciteResolveBlue } from "./incite-resolve.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { snatchRed } from "../actions/snatch.ts";
import { nimblismBlue } from "../actions/nimblism.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";

describe("Incite Resolve (OBK039) AAA", () => {
  it.each([
    [true, false],
    [false, true],
    [true, true],
    [false, false],
  ] as const)(
    "rewards a matching color only once even if both heroes load it, you = %s, them = %s",
    (self, other) => {
      const mine = self ? nimblismBlue : snatchRed;
      const theirs = other ? nimblismBlue : snatchRed;
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [inciteResolveBlue, woundingBlowRed],
          resourcePoints: 1,
          actionPoints: 1,
          deck: 6,
          deckTop: [mine],
        },
        { hero: dash, hand: [], deck: 6, deckTop: [theirs], life: 20 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.play(inciteResolveBlue);
      game.untilIdle();
      expectFabCard(Bravo, mine).toBeIn("arsenal").toBeFaceUp();
      expectFabCard(Dash, theirs).toBeIn("arsenal").toBeFaceUp();
      Bravo.playAttack(woundingBlowRed);
      game.closeCombat();
      expectFabPlayer(Dash).toHaveLife(self || other ? 14 : 16);
    },
  );
  it("ignores matching cards stranded on top of full arsenals", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [inciteResolveBlue, woundingBlowRed],
        resourcePoints: 1,
        actionPoints: 1,
        arsenal: [snatchRed],
        deck: 6,
        deckTop: [nimblismBlue],
      },
      { hero: dash, hand: [], arsenal: [snatchRed], deck: 6, deckTop: [nimblismBlue], life: 20 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.play(inciteResolveBlue);
    game.untilIdle();
    expect(Bravo.zone("arsenal")).toHaveLength(1);
    expect(Dash.zone("arsenal")).toHaveLength(1);
    Bravo.playAttack(woundingBlowRed);
    game.closeCombat();
    expectFabPlayer(Bravo).toHaveAP(0);
    expectFabPlayer(Dash).toHaveLife(16);
  });
});
