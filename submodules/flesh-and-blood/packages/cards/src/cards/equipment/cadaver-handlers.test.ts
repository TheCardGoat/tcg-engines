import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { cadaverHandlers } from "./cadaver-handlers.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { silver } from "../tokens/silver.ts";
import { prowlRed } from "../actions/prowl.ts";
import { nimblismBlue } from "../actions/nimblism.ts";

describe("Cadaver Handlers (MPA007) AAA", () => {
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
          graveyard: [cadaverHandlers],
          arena: count === 1 ? [silver] : [silver, silver],
          intellect: 0,
          deck: 6,
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      game.as(dash).endTurn();
      game.untilIdle({ optionals, entityTargets: "maximum" });
      expectFabCard(Bravo, cadaverHandlers).toBeIn(paid ? "arms" : "graveyard");
      expect(Bravo.cardsIn("arena", silver)).toHaveLength(paid ? 0 : count);
    },
  );
  it.each([true, false])(
    "weakens both defenders only against an infected hero = %s",
    (infected) => {
      const game = FabTestEngine.start(
        { hero: bravo, arms: [cadaverHandlers], hand: [prowlRed], actionPoints: 1, deck: 6 },
        {
          hero: dash,
          hand: [nimblismBlue, nimblismBlue],
          arena: infected ? [fabToken("inertia")] : [],
          life: 20,
          deck: 6,
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.playAttack(prowlRed);
      Dash.defendWith(nimblismBlue, nimblismBlue);
      game.toReaction("attacker");
      if (infected) Bravo.activate(cadaverHandlers, { entityTargets: "maximum" });
      else Bravo.expectActivationRejected(cadaverHandlers);
      game.closeCombat({ ordering: "listed" });
      expectFabCard(Bravo, cadaverHandlers).toBeIn(infected ? "graveyard" : "arms");
      expectFabPlayer(Dash).toHaveLife(infected ? 19 : 20);
    },
  );
});
