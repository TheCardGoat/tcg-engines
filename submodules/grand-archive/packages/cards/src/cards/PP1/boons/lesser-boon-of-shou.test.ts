import { advanceToMain } from "../../../testing/decisions.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { describe, it, expect } from "vitest";
import { lesserBoonOfShou } from "./lesser-boon-of-shou.ts";
import { proveClassLockedBoon } from "../../../testing/class-locked-boon.ts";

/** @covers rSIXf50oBc-a1 */
describe("Lesser Boon of Shou — Class Locked", () => {
  proveClassLockedBoon(lesserBoonOfShou);
});

/** @covers rSIXf50oBc-a2 */
/** @covers rSIXf50oBc-a3 */
it("enlightens on gain and at the start of each of its controller's end phases", () => {
  const { game, p, hero, object, q, other, bestow } = pantheon(lesserBoonOfShou);
  const count = () => object(hero).counters.enlighten ?? 0;
  expect(count()).toBe(0);
  bestow(0);
  expect(count()).toBe(1);
  for (const amount of [2, 3]) {
    advanceToMain(game, p.id, game.state.turn.number);
    expect(count()).toBe(amount);
    expect(object(q.card(other)).counters.enlighten ?? 0).toBe(0);
  }
});
