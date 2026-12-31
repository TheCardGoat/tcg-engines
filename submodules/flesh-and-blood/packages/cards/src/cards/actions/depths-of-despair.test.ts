import { describe, it } from "vitest";
import {
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { bravo } from "../heroes/bravo.ts";
import { levia } from "../heroes/levia.ts";
import { snatchRed } from "./snatch.ts";
import {
  depthsOfDespairRed,
  depthsOfDespairYellow,
  depthsOfDespairBlue,
} from "./depths-of-despair.ts";

/**
 * Depths of Despair, Red (PEN195) — Shadow Action - Attack, cost 3, 7{p}, 3{d}.
 * Printed: When this defends, banish it when the combat chain closes.
 * Blood Debt.
 *
 * CR 7.7.3–7.7.6. The delayed effect resolves before chain cleanup.
 */

describe("Depths of Despair (PEN195–197) AAA", () => {
  for (const card of [depthsOfDespairRed, depthsOfDespairYellow, depthsOfDespairBlue]) {
    it(`banishes ${card.canonicalId} on chain close after it defends`, () => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [snatchRed],
          actionPoints: 1,
          deck: 6,
        },
        {
          hero: levia,
          hand: [card],
          life: 20,
          deck: 6,
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Levia = game.as(levia);

      Bravo.playAttack(snatchRed);
      game.advanceCombatTo("defend");

      Levia.defendWith(card);
      game.advanceCombatTo("reaction");
      expectFabCard(Levia, card).toBeIn("combatChain");
      game.closeCombat({ optionals: "decline" });
      expectFabCard(Levia, card).toBeBanished();
    });
  }

  it("boundary: if it never defends, it stays in hand", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [snatchRed],
        actionPoints: 1,
        deck: 6,
      },
      {
        hero: levia,
        hand: [depthsOfDespairRed],
        life: 20,
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Levia = game.as(levia);

    Bravo.playAttack(snatchRed);
    game.advanceCombatTo("defend");
    Levia.defendWith();
    game.closeCombat({ optionals: "decline" });

    expectFabCard(Levia, depthsOfDespairRed).toBeIn("hand");
  });

  it("timing: Blood Debt drains 1 life at end phase only while this is banished", () => {
    const banished = FabTestEngine.start(
      {
        hero: levia,
        hand: [],
        banished: [depthsOfDespairRed],
        life: 20,
        deck: 6,
      },
      { hero: bravo, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    banished.as(levia).endTurn();
    banished.untilIdle({ optionals: "decline" });
    expectFabPlayer(banished.as(levia)).toHaveLife(19);

    const inHand = FabTestEngine.start(
      {
        hero: levia,
        hand: [depthsOfDespairRed],
        life: 20,
        deck: 6,
      },
      { hero: bravo, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    inHand.as(levia).endTurn();
    inHand.untilIdle({ optionals: "decline" });
    expectFabPlayer(inHand.as(levia)).toHaveLife(20);
  });
});
