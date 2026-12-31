import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { voltaicSphere } from "../../FTC/actions/voltaic-sphere.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { mendcallMercy } from "./mendcall-mercy.ts";

/** @covers 2RKjpzEFV6-a1 */
describe("Mendcall Mercy — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: mendcallMercy, discount: 1 });
});

/** @covers 2RKjpzEFV6-a2 */
for (const own of [true, false])
  for (const level of [0, 1, 2])
    it(`recovers three times the target's base level and awards Favor only for an opponent, own=${own}, level=${level}`, () => {
      const { p, q, hero, other, pay, pass, object, hasFavor } = pantheon(mendcallMercy, {
        level,
        reserve: 10,
        zones: { hand: [mendcallMercy, ...copies(4, voltaicSphere)] },
      });
      const target = own ? hero : q.card(other);
      for (const spell of p.cards(voltaicSphere)) {
        p.activate(spell, { reservePayment: pay(2), targets: { "target-1": [target.objectId] } });
        pass();
      }
      expect(object(target).damage).toBe(6);
      p.activate(mendcallMercy, {
        reservePayment: pay(2),
        targets: { "target-player": [own ? p.id : q.id] },
      });
      pass();
      expect(object(target).damage).toBe(6 - (own ? 3 * level : 0));
      expect(hasFavor()).toBe(!own);
    });
