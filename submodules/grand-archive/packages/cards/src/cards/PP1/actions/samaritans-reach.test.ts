import { pantheon } from "../../../testing/pantheon.ts";
import { pantheonBarrier } from "../tokens/pantheon-barrier.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { samaritansReach } from "./samaritans-reach.ts";

/** @covers MskPCrbv0L-a1 */
describe("Samaritan's Reach — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({
    card: samaritansReach,
    discount: 1,
    preparation: "attacking-enemy-ally",
  });
});

/** @covers MskPCrbv0L-a2 */
for (const friendly of [true, false])
  it(`awards Favor for protecting someone else's unit only, friendly defender=${friendly}`, () => {
    const { game, p, q, r, hero, other, pay, pass, object, hasFavor, opportunity } = pantheon(
      samaritansReach,
      {
        firstPlayer: "playerTwo",
        reserve: 2,
        zones: { hand: [samaritansReach], field: [giantTortoise] },
        second: { field: [giantTortoise] },
        third: { field: [giantTortoise] },
      },
    );
    const attacker = q.card(giantTortoise),
      defender = friendly ? hero : r.card(other);
    q.declareAttack(attacker, defender);
    opportunity(p);
    const use = (ref: typeof attacker) =>
      p.activate(samaritansReach, {
        reservePayment: pay(2),
        targets: { "target-attacking-ally": [ref.objectId] },
      });
    for (const illegal of [hero, p.card(giantTortoise), r.card(giantTortoise)])
      expect(() => use(illegal)).toThrow();
    use(attacker);
    pass();
    expect(object(q.card(pantheonBarrier)).counters.durability).toBe(3);
    expect(hasFavor()).toBe(!friendly);
    game.resolveCombatWithoutRetaliation();
    expect(object((friendly ? p : r).card(pantheonBarrier)).counters.durability).toBe(5);
  });
