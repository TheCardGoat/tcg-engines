import { attackScenario } from "../../../testing/attack-scenario.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { refreshingSlice } from "./refreshing-slice.ts";
import { it, expect } from "vitest";

/** @covers oLGzDmCBQ9-a1 */
for (const level of [0, 2])
  for (const branch of ["pay", "decline", "off-class"])
    it(`requires an extra three to recover three plus level, level=${level}, ${branch}`, () => {
      const { game, p, attack, hero, object, pay } = attackScenario(refreshingSlice, 3, {
        level,
        matching: branch !== "off-class",
        damage: 10,
        reserve: 4,
      });
      attack();
      passEffectsStack(game);
      if (branch !== "off-class") answerDecision(game, "resolve-optional-effect", branch === "pay");
      if (branch === "pay") {
        for (const n of [2, 4])
          expect(() =>
            answerDecision(game, "resolve-effect-payment", { reservePayment: pay(n) }),
          ).toThrow();
        answerDecision(game, "resolve-effect-payment", { reservePayment: pay(3) });
      }
      expect(object(hero).damage).toBe(branch === "pay" ? 7 - level : 10);
      expect(p.zone("memory")).toHaveLength(branch === "pay" ? 6 : 3);
      game.resolveCombatWithoutRetaliation();
    });
