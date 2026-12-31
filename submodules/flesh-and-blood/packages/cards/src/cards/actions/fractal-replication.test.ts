import { describe, it } from "vitest";
import {
  expectCombat,
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { spearsOfSurrealityRed } from "./spears-of-surreality.ts";
import { wreckerRompBlue } from "./wrecker-romp.ts";
import {
  createFabMatchContext,
  restoreFabMatchSnapshot,
  serializeFabMatchSnapshot,
} from "@tcg/flesh-and-blood-engine/runtime";
import { dash } from "../heroes/dash.ts";
import { prism } from "../heroes/prism.ts";
import { snatchRed } from "./snatch.ts";
import { phantasmalHazeYellow } from "./phantasmal-haze.ts";
import { fractalReplicationRed } from "./fractal-replication.ts";

/**
 * Fractal Replication (EVR138) — Illusionist Attack.
 *
 * Errata Bulletin #5: when you play or defend with this, it gains the base
 * abilities of all Illusionist attack action cards on the combat chain.
 * Its {p}/{d} equal the greatest base {p}/{d} among those cards.
 */

describe("Fractal Replication (EVR138) AAA", () => {
  it("gets go again from Spears of Surreality", () => {
    const game = FabTestEngine.start(
      {
        hero: prism,
        hand: [spearsOfSurrealityRed, fractalReplicationRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const actor = game.as(prism);
    actor.playAttack(spearsOfSurrealityRed);
    game.advanceCombatTo("resolution");
    actor.playAttack(fractalReplicationRed);
    expectCombat(game).toHaveKeyword("go-again");
    expectCombat(game).toHaveKeyword("phantasm");
    expectCombat(game).toHaveAttackPower(5);
    game.helpers.resolveRestOfCombat();
    expectFabPlayer(actor).toHaveAP(1);
    expectFabPlayer(game.as(dash)).toHaveLife(10);
  });

  it("acquires base abilities from two Illusionist attacks and creates a shield when destroyed", () => {
    const game = FabTestEngine.start(
      {
        hero: prism,
        hand: [phantasmalHazeYellow, spearsOfSurrealityRed, fractalReplicationRed],
        resourcePoints: 4,
        actionPoints: 2,
        deck: 6,
      },
      { hero: dash, hand: [wreckerRompBlue], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const actor = game.as(prism);
    actor.playAttack(phantasmalHazeYellow);
    game.advanceCombatTo("resolution");
    actor.playAttack(spearsOfSurrealityRed);
    game.advanceCombatTo("resolution");
    actor.playAttack(fractalReplicationRed);
    expectCombat(game).toHaveKeyword("go-again");
    expectCombat(game).toHaveAttackPower(7);
    const state = game.getState();
    const restored = FabTestEngine.fromState(
      restoreFabMatchSnapshot(
        serializeFabMatchSnapshot(state),
        createFabMatchContext(state.cardDefinitions, state.publicCardIdentities),
      ),
    );
    restored.as(dash).defendWith(wreckerRompBlue);
    restored.closeCombat({ optionals: "decline", ordering: "listed" });
    expectFabPlayer(restored.as(prism)).toHaveTokenCount("spectral-shield", 1);
    expectFabPlayer(restored.as(dash)).toHaveLife(8);

    game.as(dash).defendWith(wreckerRompBlue);
    game.closeCombat({ optionals: "decline", ordering: "listed" });
    expectFabPlayer(actor).toHaveTokenCount("spectral-shield", 1);
    expectFabCard(actor, fractalReplicationRed).toBeIn("graveyard");
    expectFabPlayer(game.as(dash)).toHaveLife(8);
  });

  it("happy: defending with this against an Illusionist attack takes that attack's base {d}", () => {
    const game = FabTestEngine.start(
      {
        hero: prism,
        hand: [phantasmalHazeYellow],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      {
        hero: dash,
        hand: [fractalReplicationRed],
        life: 20,
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);
    const Dash = game.as(dash);

    Prism.playAttack(phantasmalHazeYellow);
    Dash.defendWith(fractalReplicationRed);
    game.passBoth();

    expectFabCard(Dash, fractalReplicationRed).toHaveDefense(3);
    game.helpers.resolveRestOfCombat();
    expectFabPlayer(Dash).toHaveLife(16);
  });

  it("boundary: defending with this against a Generic attack has no Illusionist {d} to copy", () => {
    const game = FabTestEngine.start(
      {
        hero: dash,
        hand: [snatchRed],
        actionPoints: 1,
        deck: 6,
      },
      {
        hero: prism,
        hand: [fractalReplicationRed],
        life: 20,
        deck: 6,
      },
      { ...FAB_MANUAL_HARNESS, firstPlayer: dash },
    );
    const Dash = game.as(dash);
    const Prism = game.as(prism);

    Dash.playAttack(snatchRed);
    Prism.defendWith(fractalReplicationRed);
    game.passBoth();

    expectFabCard(Prism, fractalReplicationRed).toHaveDefense(0);
    game.helpers.resolveRestOfCombat();
    expectFabPlayer(Prism).toHaveLife(16);
  });

  it("timing: after the chain closes this no longer copies the Illusionist {d}", () => {
    const game = FabTestEngine.start(
      {
        hero: prism,
        hand: [phantasmalHazeYellow],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      {
        hero: dash,
        hand: [fractalReplicationRed],
        life: 20,
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);
    const Dash = game.as(dash);

    Prism.playAttack(phantasmalHazeYellow);
    Dash.defendWith(fractalReplicationRed);
    game.passBoth();
    expectFabCard(Dash, fractalReplicationRed).toHaveDefense(3);
    game.helpers.resolveRestOfCombat();

    expectFabCard(Dash, fractalReplicationRed).toBeIn("graveyard");
    expectFabCard(Dash, fractalReplicationRed).toHaveDefense(0);
  });
});
