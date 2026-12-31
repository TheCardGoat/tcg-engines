import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { phialOfCalamity } from "./phial-of-calamity.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { silver } from "../tokens/silver.ts";
import { spiderSBite } from "../weapons/spider-s-bite.ts";
import { nimblismBlue } from "../actions/nimblism.ts";

describe("Phial of Calamity (MPA006) AAA", () => {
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
          graveyard: [phialOfCalamity],
          arena: count === 1 ? [silver] : [silver, silver],
          intellect: 0,
          deck: 6,
        },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      game.as(dash).endTurn();
      game.untilIdle({ optionals, entityTargets: "maximum" });
      expectFabCard(Bravo, phialOfCalamity).toBeIn(paid ? "weapon1" : "graveyard");
      expect(Bravo.cardsIn("arena", silver)).toHaveLength(paid ? 0 : count);
    },
  );
  it.each([true, false])(
    "pays for the dagger and gives a disease only when it hits = %s",
    (hit) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          weapon1: [spiderSBite],
          weapon2: [phialOfCalamity],
          resourcePoints: 3,
          actionPoints: 1,
          hand: [],
          deck: 6,
        },
        { hero: dash, hand: [nimblismBlue], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      Bravo.activateAttack(spiderSBite);
      if (!hit) Dash.defendWith(nimblismBlue);
      game.toReaction("attacker");
      Bravo.activate(phialOfCalamity, { entityTargets: "maximum" });
      if (hit) {
        game.advanceToDecision(Bravo, "ordering");
        Bravo.chooseListedOrder();
        game.advanceToDecision(Bravo, "effect-resolution");
        Bravo.choose("frailty");
      }
      game.closeCombat({ ordering: "listed" });
      expectFabPlayer(Bravo).toHaveResourceCount(0);
      expectFabCard(Bravo, phialOfCalamity).toBeIn("graveyard");
      expectFabPlayer(Dash).toHaveTokenCount("frailty", hit ? 1 : 0);
    },
  );
});
