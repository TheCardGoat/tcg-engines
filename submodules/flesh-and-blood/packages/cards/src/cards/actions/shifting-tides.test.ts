import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { bravo } from "../heroes/bravo.ts";
import { nimblismBlue } from "./nimblism.ts";
import { snatchRed } from "./snatch.ts";
import { shiftingTidesBlue } from "./shifting-tides.ts";

describe("Shifting Tides (SEA148) AAA", () => {
  it.each([
    { top: nimblismBlue, pitch: 3, blue: true },
    { top: snatchRed, pitch: 1, blue: false },
  ])(
    "pitches $top.slug and gains $pitch resources when the turn starts",
    ({ top, pitch, blue }) => {
      const game = FabTestEngine.start(
        { hero: dash, hand: [], deck: 6 },
        {
          hero: bravo,
          arena: [shiftingTidesBlue],
          hand: 4,
          resourcePoints: 0,
          deckTop: [top],
          deck: 6,
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      game.as(dash).endTurn();
      game.helpers.resolveUntilIdle();
      expectFabCard(Bravo, top).toBeIn("pitch");
      expectFabPlayer(Bravo).toHaveResourceCount(pitch);
      if (blue) {
        expect(Bravo.zone("deck")[0]).toBe(shiftingTidesBlue.canonicalId);
      } else {
        expectFabCard(Bravo, shiftingTidesBlue).toBeIn("graveyard");
      }
    },
  );

  it("when the deck is empty no blue card is pitched", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [], deck: 6 },
      { hero: bravo, arena: [shiftingTidesBlue], hand: 4, resourcePoints: 0, deck: [] },
      FAB_MANUAL_HARNESS,
    );
    game.as(dash).endTurn();
    game.helpers.resolveUntilIdle();
    const Bravo = game.as(bravo);
    expectFabCard(Bravo, shiftingTidesBlue).toBeIn("graveyard");
    expectFabPlayer(Bravo).toHaveResourceCount(0);
  });

  it("timing: does not fire at the start of the opponent's turn", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        arena: [shiftingTidesBlue],
        hand: [],
        deck: [nimblismBlue, snatchRed],
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);

    game.as(bravo).endTurn();
    game.untilIdle();

    expectFabCard(Bravo, shiftingTidesBlue).toBeIn("arena");
    expect(Bravo.zone("pitch")).toHaveLength(0);
  });
});
