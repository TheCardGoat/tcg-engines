import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { plaguewardenSWraps } from "./plaguewarden-s-wraps.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { silver } from "../tokens/silver.ts";
import { prowlRed } from "../actions/prowl.ts";
import { snatchRed } from "../actions/snatch.ts";
import { nimblismBlue } from "../actions/nimblism.ts";

describe("Plaguewarden's Wraps (MPA011) AAA", () => {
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
          graveyard: [plaguewardenSWraps],
          arena: count === 1 ? [silver] : [silver, silver],
          intellect: 0,
          deck: 6,
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      game.as(dash).endTurn();
      game.untilIdle({ optionals, entityTargets: "maximum" });
      expectFabCard(Bravo, plaguewardenSWraps).toBeIn(paid ? "arms" : "graveyard");
      expect(Bravo.cardsIn("arena", silver)).toHaveLength(paid ? 0 : count);
    },
  );
  it.each([true, false])(
    "transfers the disease without creating a copy if the attack hits = %s",
    (hit) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          arms: [plaguewardenSWraps],
          hand: [prowlRed],
          arena: [fabToken("inertia")],
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, hand: [snatchRed, nimblismBlue], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.playAttack(prowlRed);
      if (!hit) Dash.defendWith(snatchRed, nimblismBlue);
      game.toReaction("attacker");
      Bravo.activate(plaguewardenSWraps, { entityTargets: "maximum" });
      game.closeCombat({ ordering: "listed", entityTargets: "maximum" });
      expectFabPlayer(Bravo).toHaveTokenCount("inertia", hit ? 0 : 1);
      expectFabPlayer(Dash).toHaveTokenCount("inertia", hit ? 1 : 0);
    },
  );
});
