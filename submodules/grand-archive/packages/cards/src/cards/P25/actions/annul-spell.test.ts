import { proveNegateUnlessPaid } from "../../../testing/negate-unless-paid.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { collapsingTrap } from "../../MRC/actions/collapsing-trap.ts";
import { describe, it, expect } from "vitest";
import { annulSpell } from "./annul-spell.ts";
import { proveLevelActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";

/** @covers u817uqlk1j-a1 */
describe("annulSpell — level discount", () => {
  proveLevelActivationDiscount({
    card: annulSpell,
    discount: 1,
    threshold: 2,
    classBonus: false,
    preparation: "stack-spell",
  });
});

/** @covers u817uqlk1j-a2 */
proveNegateUnlessPaid(annulSpell, 3, 3, false);
it("rejects a Skill activation before taking reserve", () => {
  const { game, p, q, pay } = cardScenario(annulSpell, {
    firstPlayer: "playerTwo",
    reserve: 3,
    zones: { hand: [annulSpell] },
    opponent: { hand: [collapsingTrap] },
  });
  q.activate(collapsingTrap);
  q.pass();
  const before = game.state;
  expect(() =>
    p.activate(annulSpell, {
      reservePayment: pay(3),
      targets: { "target-stack-item": [game.state.stack.at(-1)!.id] },
    }),
  ).toThrow();
  expect(game.state).toEqual(before);
});
