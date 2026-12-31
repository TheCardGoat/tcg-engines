import { describe, expect, it } from "vitest";
import { FabTestEngine } from "@tcg/flesh-and-blood-engine/testing";
import { briar } from "../heroes/briar.ts";
import { dash } from "../heroes/dash.ts";
import { earthloreSurgeRed, earthloreSurgeYellow, earthloreSurgeBlue } from "./earthlore-surge.ts";
import { brutalAssaultBlue } from "./brutal-assault.ts";

const manual = { autoPassPriority: false, autoPitch: false, pitchStack: "manual" } as const;

// earthlore-surge-red (ELE137) — Earth Action, cost 2, go again.
// Printed: "The next attack action card you play this turn gains +5{p}."
describe("Earthlore Surge family AAA", () => {
  it.each([
    { card: earthloreSurgeRed, expected: 9 },
    { card: earthloreSurgeYellow, expected: 8 },
    { card: earthloreSurgeBlue, expected: 7 },
  ])("$card.slug increases the next attack action", ({ card, expected }) => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        hand: [card, brutalAssaultBlue],
        resourcePoints: 6,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, deck: 6 },
      manual,
    );
    const Briar = game.as(briar);

    Briar.play(card);
    game.helpers.resolveUntilIdle();
    Briar.attackWith(brutalAssaultBlue);
    expect(game.combat()?.activeLink?.attackPower).toBe(expected);
  });

  it("boundary: without Earthlore Surge the attack is at its printed base power", () => {
    const game = FabTestEngine.start(
      { hero: briar, hand: [brutalAssaultBlue], resourcePoints: 2, actionPoints: 1, deck: 6 },
      { hero: dash, deck: 6 },
      manual,
    );
    const Briar = game.as(briar);

    Briar.attackWith(brutalAssaultBlue);
    expect(game.combat()?.activeLink?.attackPower).toBe(4);
  });

  it("timing: go again refunds the action point spent to play Earthlore Surge", () => {
    const game = FabTestEngine.start(
      { hero: briar, hand: [earthloreSurgeRed], resourcePoints: 2, actionPoints: 1, deck: 6 },
      { hero: dash, deck: 6 },
      manual,
    );
    const Briar = game.as(briar);

    expect(Briar.actionPoints()).toBe(1);
    Briar.play(earthloreSurgeRed);
    game.helpers.resolveUntilIdle();
    // −1 AP to play the Action, +1 AP from go again = still 1.
    expect(Briar.actionPoints()).toBe(1);
  });
});
