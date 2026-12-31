import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { assassinsMantle } from "./assassins-mantle.ts";
import { it, expect } from "vitest";

/** @covers 3tcs0axa03-a1 */
for (const accept of [false, true])
  for (const amount of [2, "unpreventable"] as const)
    it(`requires actual damage prevention before granting preparation, accept=${accept}, hit=${amount}`, () => {
      const f = cardScenario(assassinsMantle, {
        reserve: 3,
        zones: { field: [assassinsMantle], hand: damageSpells(amount, 1) },
      });
      const { p, game, object } = f,
        source = p.card(assassinsMantle),
        hero = p.zone("field")[0]!;
      dealSpellDamage(f, hero, amount);
      expect(currentDecision(game)).toMatchObject({
        kind: "choose-replacement",
        playerId: p.id,
        mode: "optional",
      });
      answerDecision(game, "choose-replacement", accept);
      passEffectsStack(game);
      const prevented = accept && amount === 2;
      expect(object(source).zone).toBe(accept ? "banishment" : "field");
      expect(object(hero).damage).toBe(prevented ? 1 : 2);
      expect(object(hero).counters.preparation ?? 0).toBe(prevented ? 1 : 0);
      dealSpellDamage(f, hero, 1);
      if (!accept) {
        answerDecision(game, "choose-replacement", true);
        passEffectsStack(game);
      }
      expect(object(hero).damage).toBe(accept ? (prevented ? 2 : 3) : 2);
      expect(object(hero).counters.preparation ?? 0).toBe(!accept || prevented ? 1 : 0);
    });
