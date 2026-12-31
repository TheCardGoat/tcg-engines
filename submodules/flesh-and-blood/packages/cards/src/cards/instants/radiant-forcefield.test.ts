import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { volticBoltBlue, volticBoltRed } from "../actions/voltic-bolt.ts";
import { fang } from "../heroes/fang.ts";
import { malignRed } from "../actions/malign.ts";
import { blazeFiremind } from "../heroes/blaze-firemind.ts";
import { dash } from "../heroes/dash.ts";
import { prism } from "../heroes/prism.ts";
import { nimblismBlue } from "../actions/nimblism.ts";
import { snatchRed } from "../actions/snatch.ts";
import { radiantForcefieldYellow } from "./radiant-forcefield.ts";

/**
 * Radiant Forcefield (DTD081) — Light Instant Aura.
 *
 * Printed: If your hero would be dealt damage, banish a card from your hero's
 *          soul to prevent 1 of that damage.
 *          When there are no cards in your hero's soul, destroy this.
 */

describe("Radiant Forcefield (DTD081) AAA", () => {
  it("happy: banishing a soul card prevents 1 of the incoming damage", () => {
    const game = FabTestEngine.start(
      {
        hero: prism,
        hand: [radiantForcefieldYellow],
        soul: [nimblismBlue],
        actionPoints: 1,
        life: 20,
        deck: 6,
      },
      { hero: dash, hand: [snatchRed], actionPoints: 1, life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);
    const Dash = game.as(dash);

    Prism.play(radiantForcefieldYellow);
    game.untilIdle({ ordering: "listed" });
    expectFabCard(Prism, radiantForcefieldYellow).toBeIn("arena");

    Prism.endTurn();
    Dash.playAttack(snatchRed);
    Prism.defendWith();
    game.closeCombat({ ordering: "listed", entityTargets: "minimum", optionals: "decline" });

    expectFabPlayer(Prism).toHaveLife(17);
    expectFabCard(Prism, nimblismBlue).toBeBanished();
  });

  it("must banish one chosen card even when Malign forbids prevention", () => {
    const game = FabTestEngine.start(
      { hero: fang, hand: [malignRed], resourcePoints: 1, actionPoints: 1, deck: 6 },
      {
        hero: prism,
        arena: [radiantForcefieldYellow],
        soul: [nimblismBlue, snatchRed],
        life: 20,
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);
    game.as(fang).playAttack(malignRed);
    game.advanceCombatTo("reaction");
    const payment = game.advanceToDecision(Prism, "entity-target");
    expect(payment.min).toBe(1);
    expect(payment.max).toBe(1);
    expect(payment.candidates).toHaveLength(2);
    Prism.targetRequired(snatchRed);
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(Prism).toHaveLife(17);
    expectFabCard(Prism, snatchRed).toBeBanished();
    expectFabCard(Prism, nimblismBlue).toBeIn("soul");
    expectFabCard(Prism, radiantForcefieldYellow).toBeIn("arena");
  });

  it("one aura banishes one card per hit and asks again for the next hit", () => {
    const game = FabTestEngine.start(
      {
        hero: blazeFiremind,
        hand: [volticBoltBlue, volticBoltRed],
        resourcePoints: 4,
        actionPoints: 2,
        deck: 6,
      },
      {
        hero: prism,
        arena: [radiantForcefieldYellow],
        soul: [nimblismBlue, snatchRed],
        life: 20,
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);
    const Blaze = game.as(blazeFiremind);
    Blaze.play(volticBoltBlue, { target: Prism.id });
    game.passBoth();
    Prism.targetRequired(nimblismBlue);
    game.untilIdle();
    expectFabCard(Prism, nimblismBlue).toBeBanished();
    expectFabCard(Prism, snatchRed).toBeIn("soul");
    expectFabPlayer(Prism).toHaveLife(18);
    Blaze.play(volticBoltRed, { target: Prism.id });
    game.untilIdle({ optionals: "decline", entityTargets: "minimum" });
    expectFabCard(Prism, snatchRed).toBeBanished();
    expectFabPlayer(Prism).toHaveLife(14);
    expectFabCard(Prism, radiantForcefieldYellow).toBeIn("graveyard");
  });

  it.each([1, 2])("two auras cannot banish a single soul card twice ($0 available)", (count) => {
    const game = FabTestEngine.start(
      { hero: blazeFiremind, hand: [volticBoltRed], resourcePoints: 2, actionPoints: 1, deck: 6 },
      {
        hero: prism,
        arena: [radiantForcefieldYellow, radiantForcefieldYellow],
        soul: count === 1 ? [nimblismBlue] : [nimblismBlue, snatchRed],
        life: 20,
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);
    game.as(blazeFiremind).play(volticBoltRed, { target: Prism.id });
    game.untilIdle({ optionals: "decline", entityTargets: "minimum", ordering: "listed" });
    expectFabPlayer(Prism).toHaveLife(15 + count);
    expect(Prism.zone("soul")).toHaveLength(0);
    expect(Prism.zone("banished")).toHaveLength(count);
    expect(Prism.cardsIn("arena", radiantForcefieldYellow)).toHaveLength(0);
  });

  it("boundary: with an empty soul the damage is not prevented and this is destroyed", () => {
    const game = FabTestEngine.start(
      {
        hero: prism,
        hand: [radiantForcefieldYellow],
        actionPoints: 1,
        life: 20,
        deck: 6,
      },
      { hero: dash, hand: [snatchRed], actionPoints: 1, life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);
    const Dash = game.as(dash);

    Prism.play(radiantForcefieldYellow);
    game.untilIdle({ ordering: "listed" });
    expectFabCard(Prism, radiantForcefieldYellow).toBeIn("graveyard");

    Prism.endTurn();
    Dash.playAttack(snatchRed);
    Prism.defendWith();
    game.closeCombat({ optionals: "decline", ordering: "listed" });

    expectFabPlayer(Prism).toHaveLife(16);
  });

  it("timing: banishing the last soul card to prevent then destroys this", () => {
    const game = FabTestEngine.start(
      {
        hero: prism,
        arena: [radiantForcefieldYellow],
        soul: [nimblismBlue],
        hand: [],
        life: 20,
        deck: 6,
      },
      { hero: dash, hand: [snatchRed], actionPoints: 1, life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);
    const Dash = game.as(dash);

    Prism.endTurn();
    Dash.playAttack(snatchRed);
    Prism.defendWith();
    game.closeCombat({ ordering: "listed", entityTargets: "minimum", optionals: "decline" });

    expectFabPlayer(Prism).toHaveLife(17);
    expectFabCard(Prism, nimblismBlue).toBeBanished();
    expectFabCard(Prism, radiantForcefieldYellow).toBeIn("graveyard");
  });
});
