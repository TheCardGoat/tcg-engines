import { pantheon } from "../../../testing/pantheon.ts";
import { pantheonBarrier } from "../tokens/pantheon-barrier.ts";
import { voltaicSphere } from "../../FTC/actions/voltaic-sphere.ts";
import { describe, it, expect } from "vitest";
import { greaterBoonOfIsis } from "./greater-boon-of-isis.ts";
import { proveLevelLockedBoon } from "../../../testing/level-locked-boon.ts";

/** @covers ZUXCYJVafM-a1 */
describe("greater-boon-of-isis class and base-level locks", () => {
  proveLevelLockedBoon({
    card: greaterBoonOfIsis,
    threshold: 2,
    classLocked: true,
    chooseNone: true,
  });
});

/** @covers ZUXCYJVafM-a2 */
for (const [level, damage] of [
  [2, 3],
  [3, 4],
  [5, 4],
  [6, 5],
] as const)
  it(`increases damage of an owned Spell using level ${level} divided by three, rounded down`, () => {
    const { game, p, q, other, object, pass, answer, pay, bestow } = pantheon(greaterBoonOfIsis, {
      reserve: 5,
      level,
      zones: { hand: [voltaicSphere] },
    });
    bestow(3);
    const barrier = q.card(pantheonBarrier);
    p.activate(voltaicSphere, {
      reservePayment: pay(2),
      targets: { "target-1": [q.card(other).objectId] },
    });
    expect(object(barrier).counters.durability).toBe(6);
    pass();
    const d = game.state.decision;
    if (d?.kind === "choose-replacement") answer(d.candidateIds[0]);
    expect(game.state.decision).toBeNull();
    expect(object(barrier).counters.durability).toBe(6 - damage);
  });
