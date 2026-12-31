import { pantheon } from "../../../testing/pantheon.ts";
import { lumberingSteed } from "../../AMB/allies/lumbering-steed.ts";
import { ordinaryHorse } from "../../AMB/allies/ordinary-horse.ts";
import { describe, it, expect } from "vitest";
import { greaterBoonOfHorses } from "./greater-boon-of-horses.ts";
import { proveLevelLockedBoon } from "../../../testing/level-locked-boon.ts";

/** @covers asZfaFnTXs-a1 */
describe("greater-boon-of-horses class and base-level locks", () => {
  proveLevelLockedBoon({
    card: greaterBoonOfHorses,
    threshold: 2,
    classLocked: true,
    chooseNone: true,
  });
});

/** @covers asZfaFnTXs-a2 */
for (const count of [0, 1, 3])
  it(`deploys ${count} chosen Horses from memory up to ten total reserve, buffs them and draws into memory`, () => {
    const { game, p, q, bestow, answer, object } = pantheon(greaterBoonOfHorses, {
      reserve: 6,
      level: 2,
      zones: { memory: [lumberingSteed, ordinaryHorse, ordinaryHorse, lumberingSteed] },
      second: { memory: [ordinaryHorse] },
    });
    const deck = p.zone("main-deck");
    bestow(6);
    const cards = p.zone("memory"),
      horses = cards.slice(0, 4);
    const before = game.state;
    for (const invalid of [
      [q.card(ordinaryHorse).objectId],
      [cards[4]!.objectId],
      [horses[0]!.objectId, horses[1]!.objectId, horses[3]!.objectId],
    ]) {
      expect(() => answer(invalid)).toThrow();
      expect(game.state).toEqual(before);
    }
    const selected = horses.slice(0, count);
    answer(selected.map((c) => c.objectId));
    for (const [index, horse] of horses.entries()) {
      expect(object(horse).zone).toBe(index < count ? "field" : "memory");
      expect(object(horse).counters.buff ?? 0).toBe(index < count ? 1 : 0);
    }
    expect(p.zone("main-deck")).toEqual(deck.slice(count));
    expect(p.zone("memory")).toEqual([...cards.slice(count), ...deck.slice(0, count)]);
    expect(q.zone("memory")).toHaveLength(1);
  });
