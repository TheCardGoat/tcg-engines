import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { needlebaneGauntlets } from "./needlebane-gauntlets.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { spiderSBite } from "../weapons/spider-s-bite.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Needlebane Gauntlets (MPA139) AAA", () => {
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
        { hero: dash, hand: [], arms: [needlebaneGauntlets], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      if (dagger) Bravo.activateAttack(spiderSBite);
      else Bravo.playAttack(snatchRed);
      Dash.defendWith(needlebaneGauntlets);
      game.toReaction("attacker");
      expectFabCard(Dash, needlebaneGauntlets).toHaveDefense(dagger ? 2 : 1);
      game.closeCombat();
      expectFabCard(Dash, needlebaneGauntlets).toBeIn("graveyard");
      expectFabPlayer(Dash).toHaveLife(dagger ? 20 : 17);
    },
  );
});
