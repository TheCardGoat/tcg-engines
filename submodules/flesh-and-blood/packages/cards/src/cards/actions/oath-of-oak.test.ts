import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { briar } from "../shared/test-recipients.ts";
import { oathOfOakRed, oathOfOakYellow, oathOfOakBlue } from "./oath-of-oak.ts";

/**
 * Oath of Oak (Red) (PEN219) — Earth Action, cost 0.
 * Printed: "Create 3 Embodiment of Earth tokens."
 */

describe("Oath of Oak family AAA", () => {
  it.each([
    { card: oathOfOakRed, expected: 3 },
    { card: oathOfOakYellow, expected: 2 },
    { card: oathOfOakBlue, expected: 1 },
  ])("$card.slug creates the printed number of Embodiments of Earth", ({ card, expected }) => {
    const game = FabTestEngine.start(
      { hero: briar, hand: [card], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);

    Briar.play(card);
    game.helpers.resolveUntilIdle();

    expectFabPlayer(Briar).toHaveTokenCount("embodiment-of-earth", expected);
    expectFabCard(Briar, card).toBeIn("graveyard");
  });

  it("boundary: the opponent receives none", () => {
    const game = FabTestEngine.start(
      { hero: briar, hand: [oathOfOakRed], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);

    Briar.play(oathOfOakRed);
    game.helpers.resolveUntilIdle();

    expectFabPlayer(game.as(dash)).toHaveTokenCount("embodiment-of-earth", 0);
    expectFabPlayer(Briar).toHaveAP(0);
  });
});
