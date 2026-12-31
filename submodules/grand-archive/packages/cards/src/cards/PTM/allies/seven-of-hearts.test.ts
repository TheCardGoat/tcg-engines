import { pantheon } from "../../../testing/pantheon.ts";
import { pantheonBarrier } from "../../PP1/tokens/pantheon-barrier.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fiveOfSpades } from "../../DTR/allies/five-of-spades.ts";
import { lesserBoonOfApollo } from "../../PP1/boons/lesser-boon-of-apollo.ts";
import { describe, it, expect } from "vitest";
import { sevenOfHearts } from "./seven-of-hearts.ts";
import { proveKindle } from "../../../testing/kindle.ts";

/** @covers nduIoPhZr1-a1 */
describe("Seven of Hearts — Kindle", () => {
  proveKindle(sevenOfHearts, 7);
});

/** @covers nduIoPhZr1-a2 */
for (const seat of [1, 2])
  it(`deals two damage to each unit of only the chosen opponent, seat ${seat}`, () => {
    const { game, p, q, r, object, pay, pass } = pantheon(lesserBoonOfApollo, {
      reserve: 12,
      zones: { field: [sevenOfHearts, fiveOfSpades, fiveOfSpades] },
      second: { field: [giantTortoise] },
      third: { field: [giantTortoise] },
    });
    const source = p.card(sevenOfHearts);
    const use = (target: typeof p, cost: number) =>
      p.activateAbility(source, "nduIoPhZr1-a2", {
        targets: { "target-opponent": [target.id] },
        reservePayment: pay(cost),
      });
    const chosen = seat === 1 ? q : r;
    const before = game.state;
    expect(() => use(p, 5)).toThrow();
    expect(() => use(chosen, 4)).toThrow();
    expect(() => use(chosen, 6)).toThrow();
    expect(game.state).toEqual(before);
    use(chosen, 5);
    pass();
    // Two hits are redirected by the selected player's barrier.
    for (const pl of [p, q, r])
      expect(object(pl.card(pantheonBarrier)).counters.durability).toBe(pl === chosen ? 2 : 6);
    expect(() => use(chosen, 5)).toThrow();
  });
