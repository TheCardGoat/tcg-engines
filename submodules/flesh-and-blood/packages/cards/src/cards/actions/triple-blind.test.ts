import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { tripleBlindRed, tripleBlindYellow, tripleBlindBlue } from "./triple-blind.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { drMortimer } from "../heroes/dr-mortimer.ts";

describe("Triple Blind (MPA103) AAA", () => {
  describe.each([tripleBlindRed, tripleBlindYellow, tripleBlindBlue])("%s", (card) => {
    it.each([drMortimer, bravo])(
      "only Mortimer lets the hit hero choose their disease, hero = %s",
      (hero) => {
        const game = FabTestEngine.start(
          { hero, hand: [card], resourcePoints: 1, actionPoints: 1, deck: 6 },
          { hero: dash, hand: [], life: 20, deck: 6 },
          FAB_MANUAL_HARNESS,
        );
        const Dash = game.as(dash);
        game.as(hero).playAttack(card);
        if (hero === drMortimer) {
          game.advanceToDecision(Dash, "effect-resolution");
          Dash.choose("inertia");
        }
        game.closeCombat({ ordering: "listed" });
        expectFabPlayer(Dash).toHaveTokenCount("inertia", hero === drMortimer ? 1 : 0);
        expectFabPlayer(game.as(hero)).toHaveTokenCount("inertia", 0);
      },
    );
  });
});
