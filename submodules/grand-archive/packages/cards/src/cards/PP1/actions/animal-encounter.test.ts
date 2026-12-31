import { answerDecision } from "../../../testing/decisions.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { animalEncounter } from "./animal-encounter.ts";

/** @covers TULjDAgAQB-a1 */
describe("Animal Encounter — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: animalEncounter, discount: 1 });
});

/** @covers TULjDAgAQB-a2 */
for (const share of [true, false])
  it(`buffs one friendly ally and gains Favor only for also buffing an opposing ally, share=${share}`, () => {
    const { game, p, q, r, pass, pay, object, hasFavor } = pantheon(animalEncounter, {
      reserve: 2,
      zones: { hand: [animalEncounter], field: [giantTortoise, blitzMage] },
      second: { field: [giantTortoise] },
      third: { field: [blitzMage] },
    });
    const own = p.card(giantTortoise),
      selected = r.card(blitzMage),
      other = q.card(giantTortoise);
    p.activate(animalEncounter, { reservePayment: pay(2) });
    pass();
    const choose = (...cards: (typeof own)[]) =>
      answerDecision(
        game,
        "resolve-effect-choice",
        cards.map((c) => c.objectId),
      );
    expect(() => choose(selected)).toThrow();
    choose(own);
    expect(() => choose(own)).toThrow();
    expect(() => choose(selected, other)).toThrow();
    choose(...(share ? [selected] : []));
    pass();
    expect(object(own).counters.buff).toBe(1);
    expect(object(selected).counters.buff ?? 0).toBe(Number(share));
    expect(object(other).counters.buff ?? 0).toBe(0);
    expect(hasFavor()).toBe(share);
  });
