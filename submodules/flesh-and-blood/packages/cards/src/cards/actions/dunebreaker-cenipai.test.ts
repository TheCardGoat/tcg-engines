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
import {
  dunebreakerCenipaiRed,
  dunebreakerCenipaiYellow,
  dunebreakerCenipaiBlue,
} from "./dunebreaker-cenipai.ts";
import { spearsOfSurrealityRed } from "./spears-of-surreality.ts";

/**
 * Dunebreaker Cenipai Red (DRO015) — Illusionist Attack Action. Phantasm.
 *
 * Printed: When this is destroyed, create an Ash token.
 */

describe("Dunebreaker Cenipai (DRO015) AAA", () => {
  it.each([dunebreakerCenipaiRed, dunebreakerCenipaiYellow, dunebreakerCenipaiBlue])(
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
      expectFabToken(game, "ash").toHaveCount(0);
    },
  );

  it("happy: phantasm-destroyed by a 6{p} attack action, an Ash is created", () => {
    const game = FabTestEngine.start(
      { hero: prism, hand: [dunebreakerCenipaiRed], resourcePoints: 3, actionPoints: 1, deck: 6 },
      { hero: bravo, hand: [brutalAssaultRed], resourcePoints: 3, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);
    const Bravo = game.as(bravo);

    Prism.playAttack(dunebreakerCenipaiRed);
    game.advanceUntil({ stopAt: "defend" });
    Bravo.defendWith(brutalAssaultRed); // 6{p} AAC: phantasm fires
    game.helpers.resolveUntilIdle();

    expectFabToken(game, "ash").toHaveCount(1);
  });

  it("boundary: defended by a non-attack card, no destroy and no token", () => {
    const game = FabTestEngine.start(
      { hero: prism, hand: [dunebreakerCenipaiRed], resourcePoints: 3, actionPoints: 1, deck: 6 },
      { hero: bravo, hand: [nimblismBlue], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);
    const Bravo = game.as(bravo);

    Prism.playAttack(dunebreakerCenipaiRed);
    game.advanceUntil({ stopAt: "defend" });
    Bravo.defendWith(nimblismBlue); // non-attack action card
    game.helpers.resolveUntilIdle();

    expectFabToken(game, "ash").toHaveCount(0);
    expectFabPlayer(Bravo).toHaveLife(17); // 20 - (power - 2 nimblism block)
  });
});
