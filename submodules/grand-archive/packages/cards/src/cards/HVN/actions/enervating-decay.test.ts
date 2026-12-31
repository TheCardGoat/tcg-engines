import { damageScenario } from "../../../testing/damage-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { flickeringCinder } from "../../DTR/actions/flickering-cinder.ts";
import { cooktechApron } from "../../PRD/items/cooktech-apron.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { enervatingDecay } from "./enervating-decay.ts";
import { proveLevelActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";

/** @covers jh9s424gjr-a1 */
describe("enervatingDecay — level discount", () => {
  proveLevelActivationDiscount({
    card: enervatingDecay,
    discount: 2,
    threshold: 5,
    classBonus: true,
    preparation: "attacking-enemy-ally",
  });
});

/** @covers jh9s424gjr-a2 */
for (const mode of ["normal", "more life", "gone"])
  it(`recovers the attacker's life immediately before destruction, ${mode}`, () => {
    const { game, p, q, object, pay } = damageScenario(enervatingDecay, 10, {
      reserve: 6,
      zones: {
        field: [giantTortoise, blitzMage],
        hand: [enervatingDecay, cooktechApron, flickeringCinder],
      },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      ally = p.card(mode === "gone" ? blitzMage : giantTortoise);
    const cast = (c: typeof hero) =>
      p.activate(enervatingDecay, {
        targets: { "target-1": [c.objectId] },
        reservePayment: pay(4),
      });
    expect(() => cast(ally)).toThrow();
    if (mode === "more life") {
      p.activate(cooktechApron, {
        targets: { "intrinsic-link-target": [ally.objectId] },
        reservePayment: pay(2),
      });
      passEffectsStack(game);
    }
    p.declareAttack(ally, foe);
    expect(() => cast(hero)).toThrow();
    cast(ally);
    if (mode === "gone")
      p.activate(flickeringCinder, {
        targets: { "target-1": [ally.objectId] },
        reservePayment: pay(1),
      });
    expect(object(hero).damage).toBe(10);
    passEffectsStack(game);
    expect(object(ally).zone).toBe("graveyard");
    expect(object(hero).damage).toBe(mode === "normal" ? 4 : mode === "more life" ? 2 : 10);
    if (game.state.combat) game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(0);
  });
