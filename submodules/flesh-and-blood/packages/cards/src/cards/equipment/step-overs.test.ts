import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { stepOvers } from "./step-overs.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { silver } from "../tokens/silver.ts";
import { prowlRed } from "../actions/prowl.ts";
import { dodgeBlue } from "../defense-reactions/dodge.ts";

describe("Step Overs (MPA012) AAA", () => {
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
          graveyard: [stepOvers],
          arena: count === 1 ? [silver] : [silver, silver],
          intellect: 0,
          deck: 6,
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      game.as(dash).endTurn();
      game.untilIdle({ optionals, entityTargets: "maximum" });
      expectFabCard(Bravo, stepOvers).toBeIn(paid ? "legs" : "graveyard");
      expect(Bravo.cardsIn("arena", silver)).toHaveLength(paid ? 0 : count);
    },
  );
  it.each([true, false])(
    "tracks a defense reaction from play, including while on stack = %s",
    (onStack) => {
      const game = FabTestEngine.start(
        { hero: bravo, legs: [stepOvers], hand: [prowlRed], actionPoints: 1, deck: 6 },
        { hero: dash, hand: [dodgeBlue], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.playAttack(prowlRed);
      game.toReaction("attacker");
      Bravo.expectActivationRejected(stepOvers);
      Bravo.pass();
      Dash.play(dodgeBlue);
      if (onStack) Dash.pass();
      else game.passBoth();
      Bravo.activate(stepOvers, { entityTargets: "maximum" });
      game.closeCombat({ ordering: "listed" });
      expectFabCard(Bravo, stepOvers).toBeIn("graveyard");
      expectFabPlayer(Bravo).toHaveAP(1);
    },
  );
});
