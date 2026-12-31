import { passEffectsStack, declareResolvedAttack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { hydroguardRetainer } from "../../AMB/allies/hydroguard-retainer.ts";
import { takePoint } from "../../P24/actions/take-point.ts";
import { vanguardsReversal } from "./vanguards-reversal.ts";
import { it, expect } from "vitest";

/** @covers vghJqNdG8F-a1 */
for (const matching of [true, false])
  for (const taunt of [false, true])
    it(`checks the champion's Taunt, ignores the ally's Taunt, matching=${matching}, taunt=${taunt}`, () => {
      const { game, p, q, pay, object, activateFor } = cardScenario(vanguardsReversal, {
        matching,
        reserve: 8,
        zones: { hand: [vanguardsReversal, takePoint], field: [hydroguardRetainer] },
      });
      const hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!;
      if (taunt) {
        p.activate(takePoint, { reservePayment: pay(2) });
        passEffectsStack(game);
      }
      activateFor(vanguardsReversal, matching && taunt ? 2 : 5, {
        attackAttackerId: hero.objectId,
      });
      passEffectsStack(game);
      declareResolvedAttack(game, hero.objectId, foe.objectId, "attack with Vanguard's Reversal");
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(5);
    });
