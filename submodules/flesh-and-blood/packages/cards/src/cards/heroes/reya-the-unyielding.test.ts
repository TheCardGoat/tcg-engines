import { describe, expect, it } from "vitest";
import {
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { bravo } from "./bravo.ts";
import { notSoMightyBlue } from "../blocks/not-so-mighty.ts";
import { forgedForWarYellow } from "../actions/forged-for-war.ts";
import { snatchRed } from "../actions/snatch.ts";
import { scabskinLeathers } from "../equipment/scabskin-leathers.ts";
import { reyaTheUnyielding } from "./reya-the-unyielding.ts";

describe("Reya, the Unyielding (SMP005) AAA", () => {
  it.each([
    { card: notSoMightyBlue, expected: 1, label: "a Block with positive defense" },
    { card: forgedForWarYellow, expected: 0, label: "an Action with positive defense" },
  ])("grants Protect only to eligible defenders from hand – $label", ({ card, expected }) => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [snatchRed], deck: 6 },
      { hero: reyaTheUnyielding, hand: [card], life: 21, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Reya = game.as(reyaTheUnyielding);
    game.as(bravo).attackWith(snatchRed);
    Reya.defendWith(card);
    expect(game.committedEvents().filter((e) => e.name === "protect")).toHaveLength(expected);
    game.helpers.resolveRestOfCombat();
    expectFabPlayer(Reya).toHaveTokenCount("gold", 0);
  });

  it("grants Protect to equipment each time it defends while it has defense", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [snatchRed, snatchRed], actionPoints: 2, deck: 6 },
      { hero: reyaTheUnyielding, legs: [scabskinLeathers], hand: [], life: 21, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Reya = game.as(reyaTheUnyielding);
    for (const n of [1, 2]) {
      game.as(bravo).attackWith(snatchRed);
      Reya.defendWith(scabskinLeathers);
      game.helpers.resolveRestOfCombat();
      expect(game.committedEvents().filter((e) => e.name === "protect")).toHaveLength(n);
      expectFabPlayer(Reya).toHaveTokenCount("gold", 0);
    }
    expectFabPlayer(Reya).toHaveLife(16);
  });
});
