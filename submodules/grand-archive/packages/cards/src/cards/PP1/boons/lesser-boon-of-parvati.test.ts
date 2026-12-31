import { pantheon } from "../../../testing/pantheon.ts";
import { pantheonBarrier } from "../tokens/pantheon-barrier.ts";
import { lesserBoonOfParvati } from "./lesser-boon-of-parvati.ts";
import { it, expect } from "vitest";

/** @covers NidqQ6MOuy-a1 */
for (const seat of [0, 1, 2])
  it(`adds six durability to a friendly Siegeable domain or three to another player's, seat ${seat}`, () => {
    const { players, hero, bestow, answer, object } = pantheon(lesserBoonOfParvati);
    const barriers = players.map((pl) => pl.card(pantheonBarrier));
    bestow(0);
    expect(() => answer([hero.objectId])).toThrow();
    answer([barriers[seat]!.objectId]);
    expect(barriers.map((b) => object(b).counters.durability)).toEqual(
      barriers.map((_, i) => (i === seat ? (i === 0 ? 12 : 9) : 6)),
    );
  });
