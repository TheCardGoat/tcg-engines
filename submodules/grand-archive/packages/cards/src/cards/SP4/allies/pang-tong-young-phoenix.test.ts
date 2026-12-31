import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { overlordMkIii } from "../../EVP/allies/overlord-mk-iii.ts";
import { pangTongYoungPhoenix } from "./pang-tong-young-phoenix.ts";
import { it, expect } from "vitest";

/** @covers 0mz09ojy0t-a1 */
for (const hand of [1, 2, 3])
  for (const amount of [1, 3, 5])
    it(`caps only damage above three to a friendly unit with equal hand and memory, hand=${hand}, damage=${amount}`, () => {
      const attacker = amount === 5 ? overlordMkIii : amount === 3 ? blitzMage : giantTortoise;
      const { game, p, q } = cardScenario(pangTongYoungPhoenix, {
        firstPlayer: "playerTwo",
        zones: {
          field: [pangTongYoungPhoenix, giantTortoise],
          hand: copies(hand),
          memory: copies(2),
        },
        opponent: { field: [attacker] },
      });
      const ally = p.card(giantTortoise);
      q.declareAttack(attacker, ally);
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(ally.objectId)).toBe(hand === 2 ? Math.min(amount, 3) : amount);
    });
