import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { needlebaneSteppers } from "./needlebane-steppers.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { spiderSBite } from "../weapons/spider-s-bite.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Needlebane Steppers (MPA140) AAA", () => {
  it.each([true, false])(
    "increases defense only against a dagger and breaks after combat, dagger = %s",
    (dagger) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          weapon1: [spiderSBite],
          hand: [snatchRed],
          resourcePoints: 2,
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, hand: [], legs: [needlebaneSteppers], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      if (dagger) Bravo.activateAttack(spiderSBite);
      else Bravo.playAttack(snatchRed);
      Dash.defendWith(needlebaneSteppers);
      game.toReaction("attacker");
      expectFabCard(Dash, needlebaneSteppers).toHaveDefense(dagger ? 2 : 1);
      game.closeCombat();
      expectFabCard(Dash, needlebaneSteppers).toBeIn("graveyard");
      expectFabPlayer(Dash).toHaveLife(dagger ? 20 : 17);
    },
  );
});
