import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
  expectFabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { bravo } from "../heroes/bravo.ts";
import { prism } from "../heroes/prism.ts";
import { brutalAssaultRed } from "./brutal-assault.ts";
import { nimblismBlue } from "./nimblism.ts";
import { phantasmalHazeRed, phantasmalHazeYellow, phantasmalHazeBlue } from "./phantasmal-haze.ts";
import { spearsOfSurrealityRed } from "./spears-of-surreality.ts";

/**
 * Phantasmal Haze Red (EVR147) — Illusionist Attack Action. Phantasm.
 *
 * Printed: When Phantasmal Haze is destroyed, create a Spectral Shield
 * token.
 */

describe("Phantasmal Haze (EVR147) AAA", () => {
  it.each([phantasmalHazeRed, phantasmalHazeYellow, phantasmalHazeBlue])(
    "ignores another attack being destroyed on the same chain ($slug)",
    (card) => {
      const game = FabTestEngine.start(
        {
          hero: prism,
          hand: [card, spearsOfSurrealityRed],
          resourcePoints: 5,
          actionPoints: 2,
          deck: 6,
        },
        { hero: bravo, hand: [brutalAssaultRed], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const actor = game.as(prism);
      actor.playAttack(card);
      game.advanceCombatTo("resolution");
      actor.playAttack(spearsOfSurrealityRed);
      game.as(bravo).defendWith(brutalAssaultRed);
      game.untilIdle({ optionals: "accept", entityTargets: "minimum", ordering: "listed" });
      expectFabCard(actor, spearsOfSurrealityRed).toBeIn("graveyard");
      expectFabToken(game, "spectral-shield").toHaveCount(0);
    },
  );

  it("happy: phantasm-destroyed by a 6{p} attack action, a Shield is created", () => {
    const game = FabTestEngine.start(
      { hero: prism, hand: [phantasmalHazeRed], resourcePoints: 3, actionPoints: 1, deck: 6 },
      { hero: bravo, hand: [brutalAssaultRed], resourcePoints: 3, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);
    const Bravo = game.as(bravo);

    Prism.playAttack(phantasmalHazeRed);
    game.advanceUntil({ stopAt: "defend" });
    Bravo.defendWith(brutalAssaultRed); // 6{p} AAC: phantasm fires
    game.helpers.resolveUntilIdle();

    expectFabToken(game, "spectral-shield").toHaveCount(1);
  });

  it("boundary: defended by a non-attack card, no destroy and no token", () => {
    const game = FabTestEngine.start(
      { hero: prism, hand: [phantasmalHazeRed], resourcePoints: 3, actionPoints: 1, deck: 6 },
      { hero: bravo, hand: [nimblismBlue], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);
    const Bravo = game.as(bravo);

    Prism.playAttack(phantasmalHazeRed);
    game.advanceUntil({ stopAt: "defend" });
    Bravo.defendWith(nimblismBlue); // non-attack action card
    game.helpers.resolveUntilIdle();

    expectFabToken(game, "spectral-shield").toHaveCount(0);
    expectFabPlayer(Bravo).toHaveLife(14); // 20 - (8 - 2 nimblism block)
  });
});
