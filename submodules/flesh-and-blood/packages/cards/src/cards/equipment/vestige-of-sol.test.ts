import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { boltyn } from "../heroes/boltyn.ts";
import { crossTheLineRed } from "../actions/cross-the-line.ts";
import { blessingOfAegisYellow } from "../actions/blessing-of-aegis.ts";
import { brutalAssaultBlue } from "../actions/brutal-assault.ts";
import { highOctaneRed } from "../actions/high-octane.ts";
import { snatchRed } from "../actions/snatch.ts";
import { blizzardBlue } from "../instants/blizzard.ts";
import { ballLightningRed } from "../actions/ball-lightning.ts";
import { zapRed } from "../actions/zap.ts";
import { skullhorn } from "./skullhorn.ts";
import { rompingClub } from "../weapons/romping-club.ts";
import { vestigeOfSol } from "./vestige-of-sol.ts";

/**
 * Vestige of Sol (MON060) — Light Chest Equipment. Blade Break.
 *
 * Printed: If a card has been put into your hero's soul this turn, whenever
 * you pitch a Light card, instead gain that many {r} plus 1.
 */

describe("Vestige of Sol (MON060) AAA", () => {
  it("one Light pitch pays a cost of two after a card enters the hero's soul", () => {
    const game = FabTestEngine.start(
      {
        hero: boltyn,
        chest: [vestigeOfSol],
        hand: [blessingOfAegisYellow, crossTheLineRed, brutalAssaultBlue],
        resourcePoints: 0,
        actionPoints: 2,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Boltyn = game.as(boltyn);

    Boltyn.play(blessingOfAegisYellow);
    game.helpers.resolveUntilIdle();

    // Next turn start: Blessing of Aegis puts itself into the soul (+1 life).
    Boltyn.endTurn();
    game.helpers.resolveUntilIdle({ entityTargets: "minimum" });
    game.as(dash).endTurn();
    game.helpers.resolveUntilIdle({ entityTargets: "minimum" });
    expectFabPlayer(Boltyn).toHaveLife(21); // Blessing's soul-entry trigger

    Boltyn.must.pitch(crossTheLineRed).playAttack(brutalAssaultBlue);
    game.helpers.resolveUntilIdle();
    expectFabCard(Boltyn, crossTheLineRed).toBeIn("pitch");
    expectFabPlayer(Boltyn).toHaveResourceCount(0);
    expectFabPlayer(game.as(dash)).toHaveLife(16);
  });

  it("uses the same pitch replacement when paying for a weapon activation", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [], deck: 6 },
      {
        hero: boltyn,
        chest: [vestigeOfSol],
        weapon1: [rompingClub],
        arena: [blessingOfAegisYellow],
        hand: [crossTheLineRed],
        resourcePoints: 0,
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Boltyn = game.as(boltyn);
    game.as(dash).endTurn();
    game.helpers.resolveUntilIdle({ entityTargets: "minimum" });
    expectFabCard(Boltyn, blessingOfAegisYellow).toBeIn("soul");
    Boltyn.activate(rompingClub);
    expect(game.getState().decision).toMatchObject({
      kind: "payment",
      amount: 2,
      candidates: expect.arrayContaining([
        { instanceId: Boltyn.ref(crossTheLineRed).instanceId, value: 2 },
      ]),
    });
    game.helpers.resolveUntilIdle({ paymentCanonicalId: crossTheLineRed.canonicalId });
    expectFabCard(Boltyn, crossTheLineRed).toBeIn("pitch");
    expectFabPlayer(Boltyn).toHaveResourceCount(0);
    expectFabPlayer(game.as(dash)).toHaveLife(16);
  });

  it("can pay the two resources requested by Blizzard with a single Light pitch", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [blizzardBlue], deck: 6 },
      {
        hero: boltyn,
        chest: [vestigeOfSol],
        arena: [blessingOfAegisYellow],
        hand: [crossTheLineRed, ballLightningRed],
        resourcePoints: 0,
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Boltyn = game.as(boltyn);
    const Dash = game.as(dash);
    Dash.endTurn();
    game.helpers.resolveUntilIdle({ entityTargets: "minimum" });
    Boltyn.attackWith(ballLightningRed);
    game.advanceCombatTo("reaction");
    Boltyn.pass();
    Dash.play(blizzardBlue);
    game.passBoth();
    Boltyn.chooseBoolean(true);
    game.answerDecision(Boltyn.id, {
      kind: "payment",
      instanceIds: [Boltyn.ref(crossTheLineRed).instanceId],
    });
    expectFabCard(Boltyn, crossTheLineRed).toBeIn("pitch");
    expectFabPlayer(Boltyn).toHaveResourceCount(0);
    expect(game.combat()?.activeLink?.keywords).toContain("go-again");
  });

  it("can pay Arcane Barrier 2 with one Light card during prevention", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [], deck: 6 },
      {
        hero: boltyn,
        chest: [vestigeOfSol],
        head: [skullhorn],
        arena: [blessingOfAegisYellow],
        hand: [crossTheLineRed, zapRed],
        resourcePoints: 0,
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Boltyn = game.as(boltyn);
    game.as(dash).endTurn();
    game.helpers.resolveUntilIdle({ entityTargets: "minimum" });
    expectFabPlayer(Boltyn).toHaveLife(21);
    Boltyn.play(zapRed, { target: Boltyn.id });
    game.passBoth();
    Boltyn.chooseOptions(Boltyn.expectDecision("option").options[0]!.id);
    const cardId = Boltyn.ref(crossTheLineRed).instanceId;
    expect(Boltyn.expectDecision("payment").candidates).toContainEqual({
      instanceId: cardId,
      value: 2,
    });
    game.answerDecision(Boltyn.id, { kind: "payment", instanceIds: [cardId] });
    expectFabCard(Boltyn, crossTheLineRed).toBeIn("pitch");
    expectFabPlayer(Boltyn).toHaveResourceCount(0);
    expectFabPlayer(Boltyn).toHaveLife(20);
  });

  it.each([
    { card: crossTheLineRed, remaining: 1 },
    { card: snatchRed, remaining: 0 },
  ])(
    "after soul entry $card.slug only gains the extra resource for Light",
    ({ card, remaining }) => {
      const game = FabTestEngine.start(
        { hero: dash, hand: [], deck: 6 },
        {
          hero: boltyn,
          chest: [vestigeOfSol],
          arena: [blessingOfAegisYellow],
          hand: [card, highOctaneRed],
          resourcePoints: 0,
          deck: 6,
        },
        FAB_MANUAL_HARNESS,
      );
      const Boltyn = game.as(boltyn);
      game.as(dash).endTurn();
      game.helpers.resolveUntilIdle({ entityTargets: "minimum" });
      expectFabCard(Boltyn, blessingOfAegisYellow).toBeIn("soul");
      Boltyn.must.pitch(card).play(highOctaneRed);
      game.helpers.resolveUntilIdle();
      expectFabCard(Boltyn, card).toBeIn("pitch");
      expectFabPlayer(Boltyn).toHaveResourceCount(remaining);
    },
  );

  it("boundary: with no soul entry this turn the pitch stays printed", () => {
    const game = FabTestEngine.start(
      {
        hero: boltyn,
        chest: [vestigeOfSol],
        hand: [crossTheLineRed, brutalAssaultBlue],
        resourcePoints: 0,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Boltyn = game.as(boltyn);

    // Without a soul entry this turn the pitch yields only its printed 1
    // {r} — the cost-2 swing is unpayable.
    expect(() => Boltyn.must.pitch(crossTheLineRed).play(brutalAssaultBlue)).toThrow(
      /pay|resource/i,
    );
    expectFabCard(Boltyn, crossTheLineRed).toBeIn("hand");
  });
});
