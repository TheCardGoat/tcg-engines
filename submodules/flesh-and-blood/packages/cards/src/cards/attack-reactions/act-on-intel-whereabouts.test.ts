import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { actOnIntelWhereaboutsRed } from "./act-on-intel-whereabouts.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { professionalRivalryBlue } from "../actions/professional-rivalry.ts";
import { prowlRed } from "../actions/prowl.ts";
import { snatchRed } from "../actions/snatch.ts";
import { nimblismBlue } from "../actions/nimblism.ts";

describe("Act on Intel: Whereabouts (AMO014) AAA", () => {
  it("adds power to an Assassin contract and banishes a card from the hit hero's hand", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [professionalRivalryBlue, actOnIntelWhereaboutsRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, life: 20, hand: [snatchRed, nimblismBlue], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.playAttack(professionalRivalryBlue);
    game.toReaction("attacker");
    Bravo.must.playReaction(actOnIntelWhereaboutsRed);
    game.closeCombat({ entityTargets: "pause" });
    Dash.targetRequired(Dash.cardIn("hand", snatchRed));
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(Dash).toHaveLife(18);
    expectFabCard(Dash, snatchRed).toBeBanished();
    expectFabCard(Dash, nimblismBlue).toBeIn("hand");
  });
  it("cannot target a different Assassin attack without contract", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [prowlRed, actOnIntelWhereaboutsRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.playAttack(prowlRed);
    game.toReaction("attacker");
    expect(() => Bravo.must.playReaction(actOnIntelWhereaboutsRed)).toThrow();
    expectFabCard(Bravo, actOnIntelWhereaboutsRed).toBeIn("hand");
    expectFabPlayer(Bravo).toHaveResourceCount(1);
  });
});
