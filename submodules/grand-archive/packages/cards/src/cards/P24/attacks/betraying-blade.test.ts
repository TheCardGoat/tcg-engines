import {
  answerDecision,
  passEffectsStack,
  declareResolvedAttack,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { betrayingBlade } from "./betraying-blade.ts";

/** @covers qwxvzfkpaj-a2 */
describe("Betraying Blade — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: betrayingBlade });
});

/** @covers qwxvzfkpaj-a1 */
for (const payCost of [true, false])
  it(`offers two reserve only after the attack is declared, payment=${payCost}`, () => {
    const { p, q, game, object, pay } = cardScenario(betrayingBlade, {
      reserve: 5,
      zones: { hand: [betrayingBlade] },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    p.activate(betrayingBlade, { reservePayment: pay(2), attackAttackerId: hero.objectId });
    passEffectsStack(game);
    declareResolvedAttack(game, hero.objectId, foe.objectId, "Betraying Blade");
    advanceCombatToTrigger(game, "qwxvzfkpaj-a1");
    passEffectsStack(game);
    expect(object(hero).counters.preparation ?? 0).toBe(0);
    answerDecision(game, "resolve-optional-effect", payCost);
    passEffectsStack(game);
    if (payCost) {
      for (const n of [1, 3])
        expect(() =>
          answerDecision(game, "resolve-effect-payment", { reservePayment: pay(n) }),
        ).toThrow();
      answerDecision(game, "resolve-effect-payment", { reservePayment: pay(2) });
      passEffectsStack(game);
    }
    expect(object(hero).counters.preparation ?? 0).toBe(payCost ? 1 : 0);
    expect(p.zone("memory")).toHaveLength(payCost ? 4 : 2);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(2);
  });
