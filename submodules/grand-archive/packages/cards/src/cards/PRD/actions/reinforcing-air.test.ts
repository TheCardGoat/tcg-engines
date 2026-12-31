import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { corhaziLightblade } from "../../DOA/allies/corhazi-lightblade.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { reinforcingAir } from "./reinforcing-air.ts";

/** @covers TrWfgn2PV0-a1 */
describe("Reinforcing Air — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: reinforcingAir, discount: 1 });
});

/** @covers TrWfgn2PV0-a2 */
for (const matching of [true, false])
  for (const count of [0, 1, 2])
    it(`reinforces up to two different Human allies on either side, class=${matching}, count=${count}`, () => {
      const { game, p, q, pay, stat, activateFor } = cardScenario(reinforcingAir, {
        matching,
        reserve: 4,
        zones: {
          field: [blitzMage, corhaziLightblade, giantTortoise],
          hand: [reinforcingAir],
          "main-deck": copies(5),
        },
        opponent: { field: [blitzMage], "main-deck": copies(5) },
      });
      const first = q.card(blitzMage),
        second = p.card(blitzMage),
        third = p.card(corhaziLightblade),
        cost = matching ? 2 : 3;
      for (const refs of [
        [first, first],
        [first, second, third],
        [p.card(giantTortoise)],
        [p.zone("field")[0]!],
      ])
        expect(() =>
          p.activate(reinforcingAir, {
            targets: { "target-1": refs.map((ref) => ref.objectId) },
            reservePayment: pay(cost),
          }),
        ).toThrow();
      activateFor(reinforcingAir, cost, {
        targets: { "target-1": [first, second].slice(0, count).map((r) => r.objectId) },
      });
      passEffectsStack(game);
      for (const [index, unit] of [first, second].entries()) {
        const bonus = index < count ? 2 : 0;
        expect(stat(unit, "power")).toBe(3 + bonus);
        expect(stat(unit, "life")).toBe(1 + bonus);
      }
      advanceToMain(game, q.id);
      for (const unit of [first, second]) {
        expect(stat(unit, "power")).toBe(3);
        expect(stat(unit, "life")).toBe(1);
      }
    });
