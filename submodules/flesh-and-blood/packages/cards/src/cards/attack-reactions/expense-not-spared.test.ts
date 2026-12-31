import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { expenseNotSparedYellow } from "./expense-not-spared.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { prowlRed } from "../actions/prowl.ts";

describe("Expense Not Spared (MPA030) AAA", () => {
  it("requires and spends two Silver to give an Assassin attack action five power", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [prowlRed, expenseNotSparedYellow],
        arena: [fabToken("silver"), fabToken("silver")],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, life: 20, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.playAttack(prowlRed);
    game.toReaction("attacker");
    Bravo.must.playReaction(expenseNotSparedYellow);
    game.closeCombat();
    expectFabPlayer(Bravo).toHaveTokenCount("silver", 0);
    expectFabPlayer(game.as(dash)).toHaveLife(12);
  });
  it("leaves one Silver and the reaction in place if the payment is short", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [prowlRed, expenseNotSparedYellow],
        arena: [fabToken("silver")],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, life: 20, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.playAttack(prowlRed);
    game.toReaction("attacker");
    expect(() => Bravo.must.playReaction(expenseNotSparedYellow)).toThrow();
    expectFabCard(Bravo, expenseNotSparedYellow).toBeIn("hand");
    expectFabPlayer(Bravo).toHaveTokenCount("silver", 1);
  });
});
