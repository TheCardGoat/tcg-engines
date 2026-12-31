import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { echoicGuard } from "./echoic-guard.ts";

/** @covers gn1b2sbrq9-a1 */
describe("Echoic Guard — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: echoicGuard, discount: 1 });
});

/** @covers gn1b2sbrq9-a2 */
for (const accept of [true, false])
  it(`prevents on the original ally whether or not its reserve cost is paid for a copy, paid=${accept}`, () => {
    const f = cardScenario(echoicGuard, {
      matching: false,
      reserve: 11,
      zones: { hand: [echoicGuard, ...damageSpells(2, 1)] },
      opponent: { field: [giantTortoise] },
    });
    const { game, p, q, object, stat, activateFor, pay } = f,
      ally = q.card(giantTortoise);
    activateFor(echoicGuard, 3, { targets: { "target-1": [ally.objectId] } });
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", accept);
    passEffectsStack(game);
    if (accept) {
      const before = game.state;
      for (const n of [3, 5])
        expect(() =>
          answerDecision(game, "resolve-effect-payment", { reservePayment: pay(n) }),
        ).toThrow();
      expect(game.state).toEqual(before);
      answerDecision(game, "resolve-effect-payment", { reservePayment: pay(4) });
      passEffectsStack(game);
    }
    const tokens = p.zone("field").filter((c) => object(c).isToken);
    expect(tokens).toHaveLength(accept ? 1 : 0);
    expect(p.zone("memory")).toHaveLength(accept ? 7 : 3);
    if (accept) {
      const copy = tokens[0]!;
      expect([stat(copy, "power"), stat(copy, "life")]).toEqual([1, 6]);
      dealSpellDamage(f, copy, 1);
      expect(game.markedDamage(copy.objectId)).toBe(1);
    }
    dealSpellDamage(f, ally, 2);
    expect(game.markedDamage(ally.objectId)).toBe(0);
  });
