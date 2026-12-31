import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { chane } from "../heroes/chane.ts";
import { grimFeastRed, grimFeastYellow, grimFeastBlue } from "./grim-feast.ts";

/**
 * Grim Feast Red (DTD175) — Shadow Action. Blood Debt.
 *
 * Printed: You may play this from your banished zone. If you do, it costs
 * {r}{r} less to play.
 * Gain 3{h}
 */

describe("Grim Feast (DTD175) AAA", () => {
  it.each([
    { card: grimFeastRed, gain: 3 },
    { card: grimFeastYellow, gain: 2 },
    { card: grimFeastBlue, gain: 1 },
  ])("$card.slug costs 1 from banishment and restores $gain life", ({ card, gain }) => {
    const game = FabTestEngine.start(
      { hero: chane, hand: [], banished: [card], resourcePoints: 1, actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Chane = game.as(chane);
    Chane.play(card, { from: "banished" });
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Chane).toHaveResourceCount(0);
    expectFabPlayer(Chane).toHaveLife(20 + gain);
    expectFabCard(Chane, card).toBeIn("graveyard");
  });
  it("spends all three resources when played from hand", () => {
    const game = FabTestEngine.start(
      { hero: chane, hand: [grimFeastRed], resourcePoints: 3, actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Chane = game.as(chane);
    Chane.play(grimFeastRed);
    game.helpers.resolveUntilIdle();
    expectFabPlayer(Chane).toHaveResourceCount(0);
    expectFabPlayer(Chane).toHaveLife(23);
  });

  it("boundary: from hand it costs the full 3 resources", () => {
    const game = FabTestEngine.start(
      {
        hero: chane,
        hand: [grimFeastRed],
        resourcePoints: 2, // not enough without the discount
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Chane = game.as(chane);

    expect(() => Chane.play(grimFeastRed)).toThrow(/reject/i);
    expectFabCard(Chane, grimFeastRed).toBeIn("hand");
  });
});
