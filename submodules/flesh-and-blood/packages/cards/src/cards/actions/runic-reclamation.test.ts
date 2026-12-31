import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { viserai } from "../heroes/viserai.ts";
import { stingOfSorceryBlue } from "./sting-of-sorcery.ts";
import { brutalAssaultBlue } from "./brutal-assault.ts";
import { nimblismBlue } from "./nimblism.ts";
import { runicReclamationRed } from "./runic-reclamation.ts";

/**
 * Runic Reclamation (EVR104) — Runeblade Attack, cost 3, 7{p}.
 * Printed: When this hits a hero, destroy target aura they control. If you do,
 * create a Runechant token.
 */

describe("Runic Reclamation (EVR104) AAA", () => {
  it("happy: hitting a hero destroys their aura and creates a Runechant", () => {
    const game = FabTestEngine.start(
      {
        hero: viserai,
        hand: [runicReclamationRed],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      {
        hero: dash,
        arena: [stingOfSorceryBlue],
        hand: [],
        life: 20,
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Viserai = game.as(viserai);

    Viserai.playAttack(runicReclamationRed);
    game.helpers.resolveUntilIdle({ entityTargets: "minimum" });

    expectFabCard(game.as(dash), stingOfSorceryBlue).toBeIn("graveyard");
    expectFabPlayer(Viserai).toHaveTokenCount("runechant", 1);
    expectFabPlayer(game.as(dash)).toHaveLife(13);
  });

  it.each([
    { block: nimblismBlue, defense: 6, life: 19, destroyed: true },
    { block: brutalAssaultBlue, defense: 9, life: 20, destroyed: false },
  ])("triggers only on a hit against $defense defense", ({ block, life, destroyed }) => {
    const game = FabTestEngine.start(
      {
        hero: viserai,
        hand: [runicReclamationRed],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      {
        hero: dash,
        arena: [stingOfSorceryBlue],
        hand: [block, block, block],
        life: 20,
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Viserai = game.as(viserai);
    const Dash = game.as(dash);

    Viserai.playAttack(runicReclamationRed);
    game.advanceCombatTo("defend");
    Dash.defendWith(block, block, block);
    game.closeCombat({ optionals: "decline", ordering: "listed" });

    expectFabPlayer(Dash).toHaveLife(life);
    expectFabCard(Dash, stingOfSorceryBlue).toBeIn(destroyed ? "graveyard" : "arena");
    expectFabPlayer(Viserai).toHaveTokenCount("runechant", destroyed ? 1 : 0);
  });
});
