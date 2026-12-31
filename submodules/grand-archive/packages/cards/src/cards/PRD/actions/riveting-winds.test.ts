import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { rivetingWinds } from "./riveting-winds.ts";

/** @covers 6Yvt2ZTjRD-a1 */
describe("Riveting Winds — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: rivetingWinds, discount: 2 });
});

/** @covers 6Yvt2ZTjRD-a2 */
for (const matching of [true, false])
  for (const attack of [true, false])
    it(`wakes only the champion and allows a second attack, class=${matching}, prior attack=${attack}`, () => {
      const { game, p, q, object, activateFor } = cardScenario(rivetingWinds, {
        matching,
        reserve: 5,
        zones: { hand: [rivetingWinds], field: [trainingSword, giantTortoise] },
      });
      const hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!,
        sword = p.card(trainingSword),
        ally = p.card(giantTortoise);
      const hit = () => {
        p.declareAttack(hero, foe, { weaponIds: [sword.objectId] });
        game.resolveCombatWithoutRetaliation();
      };
      p.declareAttack(ally, foe);
      game.resolveCombatWithoutRetaliation();
      if (attack) {
        hit();
        expect(() => hit()).toThrow();
      }
      expect(object(hero).states.has("rested")).toBe(attack);
      activateFor(rivetingWinds, matching ? 2 : 4);
      passEffectsStack(game);
      expect(object(hero).states.has("rested")).toBe(false);
      expect(object(ally).states.has("rested")).toBe(true);
      hit();
      expect(object(foe).damage).toBe(attack ? 3 : 2);
    });
