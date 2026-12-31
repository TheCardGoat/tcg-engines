import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { battlefieldBenediction } from "./battlefield-benediction.ts";

/** @covers HcR3O8vDps-a1 */
describe("Battlefield Benediction — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: battlefieldBenediction, discount: 1 });
});

/** @covers HcR3O8vDps-a2 */
for (const left of [0, 1, 2])
  for (const right of [0, 1, 2])
    it(`checks the unit count of each opponent separately and empowers once, allies=${left},${right}`, () => {
      const { game, p, pass, pay } = pantheon(battlefieldBenediction, {
        reserve: 1,
        zones: { field: copies(3), hand: [battlefieldBenediction] },
        second: { field: copies(left) },
        third: { field: copies(right) },
      });
      p.activate(battlefieldBenediction, { reservePayment: pay(1) });
      pass();
      expect(game.state.players[p.id]!.states.empower).toBe(left === 2 || right === 2 ? 4 : 2);
    });
