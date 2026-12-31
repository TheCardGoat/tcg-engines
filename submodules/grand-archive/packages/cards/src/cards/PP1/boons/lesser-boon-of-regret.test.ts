import { pantheon } from "../../../testing/pantheon.ts";
import { lesserBoonOfRegret } from "./lesser-boon-of-regret.ts";
import { it, expect } from "vitest";

/** @covers uQeQhFl5Qm-a1 */
for (const count of [0, 1, 7])
  it(`bottoms ${count} chosen cards in order and replaces exactly those cards`, () => {
    const { p, q, bestow, answer } = pantheon(lesserBoonOfRegret, { reserve: 8 });
    const hand = p.zone("hand"),
      deck = p.zone("main-deck"),
      chosen = hand.slice(0, count).reverse();
    bestow(0);
    expect(() => answer(hand.map((c) => c.objectId))).toThrow();
    expect(() => answer([q.zone("main-deck")[0]!.objectId])).toThrow();
    answer(chosen.map((c) => c.objectId));
    expect(p.zone("main-deck")).toEqual([...deck.slice(count), ...chosen]);
    expect(p.zone("hand")).toEqual([...hand.slice(count), ...deck.slice(0, count)]);
  });
