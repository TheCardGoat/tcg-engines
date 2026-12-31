import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { actOnIntelHauntsBlue } from "./act-on-intel-haunts.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { professionalRivalryBlue } from "../actions/professional-rivalry.ts";
import { prowlRed } from "../actions/prowl.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Act on Intel: Haunts (MPA052) AAA", () => {
  it("adds power to an Assassin contract and banishes a card from the hit hero's deck", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [professionalRivalryBlue, actOnIntelHauntsBlue],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, life: 20, hand: [], deckTop: [snatchRed], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.playAttack(professionalRivalryBlue);
    game.toReaction("attacker");
    Bravo.must.playReaction(actOnIntelHauntsBlue);

    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(Dash).toHaveLife(18);
    expectFabCard(Dash, snatchRed).toBeBanished();
  });
  it("cannot target a different Assassin attack without contract", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [prowlRed, actOnIntelHauntsBlue],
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
    expect(() => Bravo.must.playReaction(actOnIntelHauntsBlue)).toThrow();
    expectFabCard(Bravo, actOnIntelHauntsBlue).toBeIn("hand");
    expectFabPlayer(Bravo).toHaveResourceCount(1);
  });
});
