import { cardistryScenario } from "../../../testing/cardistry-scenario.ts";
import { describe, it, expect } from "vitest";
import { eightOfSpades } from "./eight-of-spades.ts";
import { proveLevelActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";

/** @covers d43C0Hk6qH-a1 */
describe("eightOfSpades — level discount", () => {
  proveLevelActivationDiscount({
    card: eightOfSpades,
    discount: 4,
    threshold: 1,
    classBonus: false,
    preparation: "ordinary",
  });
});

/** @covers d43C0Hk6qH-a2 */
it("wakes the attacker after combat and permits one more attack", () => {
  const { game, p, q, object, source, activate, used } = cardistryScenario(
    eightOfSpades,
    "d43C0Hk6qH-a2",
    8,
  );
  const target = q.zone("field")[0]!;
  for (const damage of [3, 6]) {
    p.declareAttack(source, target);
    game.resolveCombatWithoutRetaliation();
    expect(object(target).damage).toBe(damage);
    expect(object(source).states.has("rested")).toBe(true);
    if (damage === 3) {
      activate();
      expect(object(source).states.has("rested")).toBe(false);
      used();
    }
  }
});
