import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { festeringExhaustionYellow } from "./festering-exhaustion.ts";
import { arakni } from "../heroes/arakni.ts";
import { dash } from "../heroes/dash.ts";
import { prowlRed } from "../actions/prowl.ts";
import { prowlBlue } from "../actions/prowl.ts";
import { snatchRed } from "../actions/snatch.ts";
import { nimblismBlue } from "../actions/nimblism.ts";

describe("Festering Exhaustion (MPA118) AAA", () => {
  it.each([true, false])(
    "applies the attack bonus before testing the hit, blocked = %s",
    (blocked) => {
      const game = FabTestEngine.start(
        {
          hero: arakni,
          hand: [prowlRed, festeringExhaustionYellow],
          resourcePoints: 1,
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, hand: [nimblismBlue, snatchRed, prowlBlue], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Arakni = game.as(arakni);
      const Dash = game.as(dash);
      Arakni.playAttack(prowlRed);
      if (blocked) Dash.defendWith(nimblismBlue, snatchRed, prowlBlue);
      game.toReaction("attacker");
      Arakni.must.playReaction(festeringExhaustionYellow);
      for (const token of ["inertia"]) expectFabPlayer(Dash).toHaveTokenCount(token, 0);
      game.closeCombat();
      for (const token of ["inertia"])
        expectFabPlayer(Dash).toHaveTokenCount(token, blocked ? 0 : 1);
      expectFabPlayer(Dash).toHaveLife(blocked ? 20 : 17);
      expectFabPlayer(Arakni).toHaveAP(1);
    },
  );
  it("rejects a non-Assassin attack without paying for the reaction", () => {
    const game = FabTestEngine.start(
      {
        hero: arakni,
        hand: [snatchRed, festeringExhaustionYellow],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Arakni = game.as(arakni);
    Arakni.playAttack(snatchRed);
    game.toReaction("attacker");
    expect(() => Arakni.must.playReaction(festeringExhaustionYellow)).toThrow();
    expectFabCard(Arakni, festeringExhaustionYellow).toBeIn("hand");
    expectFabPlayer(Arakni).toHaveResourceCount(1);
  });
});
