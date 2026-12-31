import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { freeOfBurdensRed, freeOfBurdensYellow, freeOfBurdensBlue } from "./free-of-burdens.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { silver } from "../tokens/silver.ts";

describe("Free of Burdens (MPA147) AAA", () => {
  describe.each([
    [freeOfBurdensRed, 6],
    [freeOfBurdensYellow, 5],
    [freeOfBurdensBlue, 4],
  ] as const)("%s", (card, power) => {
    it("spends one aura token and cannot repeat this turn", () => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [card],
          arena: [fabToken("inertia"), fabToken("inertia")],
          resourcePoints: 2,
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      Bravo.playAttack(card);
      game.toReaction("attacker");
      Bravo.activate(card);
      game.untilIdle({ entityTargets: "maximum" });
      expectFabPlayer(Bravo).toHaveTokenCount("inertia", 1);
      expect(() => Bravo.activate(card)).toThrow();
      game.closeCombat();
      expectFabPlayer(game.as(dash)).toHaveLife(20 - power - 1);
    });
    it("cannot spend an opponent's aura or a non-aura Silver", () => {
      const game = FabTestEngine.start(
        { hero: bravo, hand: [card], arena: [silver], resourcePoints: 2, actionPoints: 1, deck: 6 },
        { hero: dash, hand: [], arena: [fabToken("inertia")], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      Bravo.playAttack(card);
      game.toReaction("attacker");
      expect(() => Bravo.activate(card)).toThrow();
      game.closeCombat();
      expectFabPlayer(game.as(dash)).toHaveLife(20 - power);
    });
  });
});
