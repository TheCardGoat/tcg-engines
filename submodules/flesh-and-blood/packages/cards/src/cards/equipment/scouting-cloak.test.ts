import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { scoutingCloak } from "./scouting-cloak.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { silver } from "../tokens/silver.ts";
import { eradicateYellow } from "../actions/eradicate.ts";
import { wageGoldYellow } from "../actions/wage-gold.ts";

describe("Scouting Cloak (MPA010) AAA", () => {
  it.each([
    [1, "accept", false],
    [2, "decline", false],
    [2, "accept", true],
  ] as const)(
    "returns from the graveyard only with both Silver, count = %i, choice = %s",
    (count, optionals, paid) => {
      const game = FabTestEngine.start(
        { hero: dash, hand: [], deck: 6, intellect: 0 },
        {
          hero: bravo,
          hand: [],
          graveyard: [scoutingCloak],
          arena: count === 1 ? [silver] : [silver, silver],
          intellect: 0,
          deck: 6,
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      game.as(dash).endTurn();
      game.untilIdle({ optionals, entityTargets: "maximum" });
      expectFabCard(Bravo, scoutingCloak).toBeIn(paid ? "chest" : "graveyard");
      expect(Bravo.cardsIn("arena", silver)).toHaveLength(paid ? 0 : count);
    },
  );
  it("heals for each separate contract completion after activation", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        chest: [scoutingCloak],
        hand: [eradicateYellow],
        life: 11,
        actionPoints: 1,
        resourcePoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: [wageGoldYellow, wageGoldYellow] },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.playAttack(eradicateYellow);
    game.toReaction("attacker");
    Bravo.activate(scoutingCloak);
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(Bravo).toHaveLife(13).toHaveTokenCount("silver", 2);
  });
});
