import { passEffectsStack, declareResolvedAttack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { recklessSlash } from "../../DEMO22/attacks/reckless-slash.ts";
import { savageSwing } from "../../P24/attacks/savage-swing.ts";
import { generalAtArms } from "./general-at-arms.ts";
import { it, expect } from "vitest";

/** @covers 9m72c8x9oh-a1 */
for (const matching of [true, false])
  for (const attackCard of [savageSwing, recklessSlash])
    it(`applies the intent bonus only to a Polearm activation, class=${matching}, attack=${attackCard.slug}`, () => {
      const { game, p, q, object, stat, pay } = cardScenario(generalAtArms, {
        matching,
        reserve: 2,
        zones: { field: [generalAtArms], hand: [attackCard] },
        opponent: { field: [generalAtArms] },
      });
      const attack = p.card(attackCard),
        hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!;
      const printed = attackCard === savageSwing ? 2 : 3,
        bonus = matching && attackCard === savageSwing ? 2 : 0;
      p.activate(attack, { attackAttackerId: hero.objectId, reservePayment: pay(2) });
      expect(stat(attack, "power")).toBe(printed);
      passEffectsStack(game);
      declareResolvedAttack(game, hero.objectId, foe.objectId, "resolve attack");
      expect(object(attack).zone).toBe("intent");
      expect(stat(attack, "power")).toBe(printed + bonus);
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(printed + bonus);
      expect(stat(attack, "power")).toBe(printed);
    });
