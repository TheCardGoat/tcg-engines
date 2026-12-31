import { describe, expect, it } from "vitest";
import {
  expectFabPlayer,
  expectFabUnplayable,
  expectFabCard,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { levia } from "../heroes/levia.ts";
import { fastingCarcassRed } from "../actions/fasting-carcass.ts";
import { exertion } from "../tokens/exertion.ts";
import { dabbleInDarknessRed } from "../actions/dabble-in-darkness.ts";
import { nimblismBlue } from "../actions/nimblism.ts";
import { snatchRed } from "../actions/snatch.ts";
import { cullRed } from "../actions/cull.ts";
import { blasmophetLeviaConsumed } from "./blasmophet-levia-consumed.ts";

/**
 * Blasmophet, Levia Consumed (DTD164) — Shadow Demi-Hero - Demon (Levia
 * Specialization), Legendary Transform.
 *
 * Printed: "While this is in your inventory, when blood debt reduces your
 * {h} to 13, you may transform into Blasmophet, Levia Consumed."
 *
 * Begin in inventory. Only the player's own Blood Debt can offer the
 * transformation. Its replacement applies to a later trigger in the same
 * end phase, including when both triggers were created before the choice.
 */

describe("Blasmophet, Levia Consumed (DTD164) AAA", () => {
  it("an opponent's Blood Debt at 13 life does not transform Levia", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [], banished: [cullRed], life: 20, deck: 6 },
      { hero: levia, inventory: [blasmophetLeviaConsumed], life: 13, deck: 6 },
      { ...FAB_MANUAL_HARNESS, firstPlayer: dash },
    );
    const Levia = game.as(levia);
    game.as(dash).endTurn();
    game.untilIdle({ optionals: "accept" });
    expectFabPlayer(game.as(dash)).toHaveLife(19);
    expectFabPlayer(Levia).toHaveLife(13);
    expectFabCard(Levia, Levia.cardIn("inventory", blasmophetLeviaConsumed)).toBeIn("inventory");
  });

  it("a different life loss that reaches 13 cannot transform Levia", () => {
    const game = FabTestEngine.start(
      {
        hero: levia,
        inventory: [blasmophetLeviaConsumed],
        arena: [exertion],
        hand: [nimblismBlue],
        life: 14,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Levia = game.as(levia);
    Levia.play(nimblismBlue);
    game.untilIdle({ optionals: "accept" });
    expectFabPlayer(Levia).toHaveLife(13);
    expectFabCard(Levia, Levia.cardIn("inventory", blasmophetLeviaConsumed)).toBeIn("inventory");
  });

  it("transforms between two Blood Debt triggers and replaces the second loss", () => {
    const game = FabTestEngine.start(
      {
        hero: levia,
        inventory: [blasmophetLeviaConsumed],
        life: 14,
        hand: [],
        banished: [dabbleInDarknessRed, cullRed],
        deck: [
          nimblismBlue,
          nimblismBlue,
          nimblismBlue,
          nimblismBlue,
          nimblismBlue,
          nimblismBlue,
          nimblismBlue,
          nimblismBlue,
          nimblismBlue,
          snatchRed,
        ],
      },
      { hero: dash, hand: [], deck: 8 },
      FAB_MANUAL_HARNESS,
    );
    const Levia = game.as(levia);
    const Dash = game.as(dash);
    Levia.endTurn();
    game.untilIdle({ optionals: "accept", ordering: "listed" });
    expectFabCard(Levia, blasmophetLeviaConsumed).toBeIn("heroZone");
    expectFabPlayer(Levia).toHaveLife(13);
    expectFabCard(Levia, snatchRed).toBeIn("banished").toBeFaceDown();

    Dash.endTurn();
    game.untilIdle();
    expectFabPlayer(Levia).toBeActive();
    Levia.playAttack(dabbleInDarknessRed, { from: "banished" });
    expectFabCard(Levia, dabbleInDarknessRed).toBeIn("combatChain");
    const banished = Levia.cardsIn("banished", nimblismBlue);
    expect(banished).toHaveLength(1);
    expectFabCard(Levia, banished[0]!).toBeFaceDown();
  });

  it("the transformed hero grants one play per turn from banished, even with go again", () => {
    const game = FabTestEngine.start(
      {
        hero: levia,
        inventory: [blasmophetLeviaConsumed],
        life: 14,
        hand: [],
        banished: [fastingCarcassRed, dabbleInDarknessRed],
        deck: 12,
      },
      { hero: dash, hand: [], deck: 8 },
      FAB_MANUAL_HARNESS,
    );
    const Levia = game.as(levia);
    const Dash = game.as(dash);
    Levia.endTurn();
    game.untilIdle({ optionals: "accept", ordering: "listed" });
    Dash.endTurn();
    game.untilIdle();
    expectFabCard(Levia, blasmophetLeviaConsumed).toBeIn("heroZone");
    Levia.play(fastingCarcassRed, { from: "banished" });
    game.untilIdle();
    expectFabCard(Levia, fastingCarcassRed).toBeIn("graveyard");
    expectFabPlayer(Levia).toHaveAP(1);
    expectFabUnplayable(
      () => Levia.play(dabbleInDarknessRed, { from: "banished" }),
      /permission|limit/i,
    );
    expectFabCard(Levia, dabbleInDarknessRed).toBeIn("banished").toBeFaceUp();
    expectFabPlayer(Levia).toHaveAP(1);

    Levia.endTurn();
    game.untilIdle({ optionals: "decline" });
    Dash.endTurn();
    game.untilIdle({ optionals: "decline" });
    expectFabPlayer(Levia).toBeActive();
    Levia.playAttack(dabbleInDarknessRed, { from: "banished" });
    expectFabCard(Levia, dabbleInDarknessRed).toBeIn("combatChain");
  });

  it("happy: when blood debt reduces Levia to 13, she may transform into Blasmophet", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [], deck: 6 },
      {
        hero: levia,
        inventory: [blasmophetLeviaConsumed],
        banished: [cullRed], // blood debt collects at the end phase
        life: 14,
        deck: 6,
      },
      { ...FAB_MANUAL_HARNESS, firstPlayer: levia },
    );
    const Levia = game.as(levia);

    Levia.endTurn();
    game.helpers.resolveUntilIdle({ optionals: "accept", ordering: "listed" });

    // Blood debt drained 14 -> 13 and the specialization took the hero seat.
    expectFabPlayer(Levia).toHaveLife(13);
    expect(Levia.zone("heroZone")).toContain(blasmophetLeviaConsumed.canonicalId);
    expect(Levia.zone("inventory")).not.toContain(blasmophetLeviaConsumed.canonicalId);
  });

  it("boundary: declining the transform keeps Levia at 13{h}", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [], deck: 6 },
      {
        hero: levia,
        inventory: [blasmophetLeviaConsumed],
        banished: [cullRed],
        life: 14,
        deck: 6,
      },
      { ...FAB_MANUAL_HARNESS, firstPlayer: levia },
    );
    const Levia = game.as(levia);

    Levia.endTurn();
    game.helpers.resolveUntilIdle({ optionals: "decline", ordering: "listed" });

    expectFabPlayer(Levia).toHaveLife(13);
    expect(Levia.zone("heroZone")).not.toContain(blasmophetLeviaConsumed.canonicalId);
    expect(Levia.zone("inventory")).toContain(blasmophetLeviaConsumed.canonicalId);
  });
});
