import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { inciteAggressionRed } from "./incite-aggression.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { snatchRed } from "../actions/snatch.ts";
import { nimblismBlue } from "../actions/nimblism.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";

describe("Incite Aggression (OBK037) AAA", () => {
  it.each([
    [true, false],
    [false, true],
    [true, true],
    [false, false],
  ] as const)(
    "rewards a matching color only once even if both heroes load it, you = %s, them = %s",
    (self, other) => {
      const mine = self ? snatchRed : nimblismBlue;
      const theirs = other ? snatchRed : nimblismBlue;
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [inciteAggressionRed, woundingBlowRed],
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
      Bravo.play(inciteAggressionRed);
      game.untilIdle();
      expectFabCard(Bravo, mine).toBeIn("arsenal").toBeFaceUp();
      expectFabCard(Dash, theirs).toBeIn("arsenal").toBeFaceUp();
      Bravo.playAttack(woundingBlowRed);
      game.closeCombat();
      expectFabPlayer(Bravo).toHaveAP(self || other ? 1 : 0);
    },
  );
  it("ignores matching cards stranded on top of full arsenals", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [inciteAggressionRed, woundingBlowRed],
        resourcePoints: 1,
        actionPoints: 1,
        arsenal: [nimblismBlue],
        deck: 6,
        deckTop: [snatchRed],
      },
      { hero: dash, hand: [], arsenal: [nimblismBlue], deck: 6, deckTop: [snatchRed], life: 20 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.play(inciteAggressionRed);
    game.untilIdle();
    expect(Bravo.zone("arsenal")).toHaveLength(1);
    expect(Dash.zone("arsenal")).toHaveLength(1);
    Bravo.playAttack(woundingBlowRed);
    game.closeCombat();
    expectFabPlayer(Bravo).toHaveAP(0);
    expectFabPlayer(Dash).toHaveLife(16);
  });
});
