import { advanceToMain } from "../../../testing/decisions.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { describe, it, expect } from "vitest";
import { lesserBoonOfZerusa } from "./lesser-boon-of-zerusa.ts";
import { proveClassLockedBoon } from "../../../testing/class-locked-boon.ts";

/** @covers UC9byG4aD5-a1 */
describe("Lesser Boon of Zerusa — Class Locked", () => {
  proveClassLockedBoon(lesserBoonOfZerusa);
});

/** @covers UC9byG4aD5-a2 */
it("increases the price across activations and turns, without charging for failed declarations", () => {
  const { game, p, hero, object, boon, pay, pass, bestow } = pantheon(lesserBoonOfZerusa, {
    reserve: 10,
  });
  const use = (n: number) => p.activateAbility(boon, "UC9byG4aD5-a2", { reservePayment: pay(n) });
  expect(() => use(2)).toThrow();
  bestow(0);
  for (const price of [2, 3, 4]) {
    if (price === 4) advanceToMain(game, p.id, game.state.turn.number);
    const before = game.state;
    expect(() => use(price - 1)).toThrow();
    expect(game.state).toEqual(before);
    use(price);
    expect(object(hero).counters.preparation ?? 0).toBe(price - 2);
    pass();
    expect(object(hero).counters.preparation).toBe(price - 1);
  }
});
