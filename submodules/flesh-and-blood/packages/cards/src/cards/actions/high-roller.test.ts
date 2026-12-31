import { describe, expect, it } from "vitest";
import {
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { rhinar } from "../heroes/rhinar.ts";
import { dash } from "../heroes/dash.ts";
import { scabskinLeathers } from "../equipment/scabskin-leathers.ts";
import { snatchRed } from "./snatch.ts";
import { nimblismBlue } from "./nimblism.ts";
import { highRollerRed, highRollerYellow, highRollerBlue } from "./high-roller.ts";

// High Roller checks earlier rolls this turn. It never rolls a die itself.
describe("High Roller", () => {
  for (const [card, threshold] of [
    [highRollerRed, 4],
    [highRollerYellow, 5],
    [highRollerBlue, 6],
  ] as const) {
    it(card.slug + " intimidates only once without a prior roll", () => {
      const game = FabTestEngine.start(
        { hero: rhinar, hand: [card], actionPoints: 1, deck: 6 },
        { hero: dash, hand: [snatchRed, nimblismBlue, snatchRed], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      game.as(rhinar).play(card);
      game.untilIdle();
      expect(game.as(dash).zone("banished")).toHaveLength(1);
      expect(game.committedEvents().filter((e) => e.name === "roll")).toHaveLength(0);
      expectFabPlayer(game.as(rhinar)).toHaveAP(1);
    });
    it(card.slug + " intimidates twice only when a previous roll reaches " + threshold, () => {
      const seedsByFace = new Map([
        [3, 4],
        [4, 0],
        [5, 1],
        [6, 5],
      ]);
      for (const face of [threshold - 1, threshold]) {
        const game = FabTestEngine.start(
          { hero: rhinar, hand: [card], legs: [scabskinLeathers], actionPoints: 1, deck: 6 },
          { hero: dash, hand: [snatchRed, nimblismBlue, snatchRed], deck: 6 },
          { ...FAB_MANUAL_HARNESS, seed: "high-roller-" + seedsByFace.get(face) },
        );
        const Rhinar = game.as(rhinar);
        Rhinar.must.activate(scabskinLeathers);
        game.untilIdle();
        expect(game.lastDieFace()).toBe(face);
        Rhinar.play(card);
        game.untilIdle();
        expect(game.as(dash).zone("banished")).toHaveLength(face === threshold ? 2 : 1);
        expect(game.committedEvents().filter((e) => e.name === "roll")).toHaveLength(1);
      }
    });
  }
  it("does not invent a card when the opposing hand is empty", () => {
    const game = FabTestEngine.start(
      { hero: rhinar, hand: [highRollerRed], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    game.as(rhinar).play(highRollerRed);
    game.untilIdle();
    expect(game.as(dash).zone("banished")).toHaveLength(0);
    expectFabPlayer(game.as(rhinar)).toHaveAP(1);
  });
});
