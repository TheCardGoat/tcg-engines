import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { advanceToPhase } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { pantheonBarrier } from "../tokens/pantheon-barrier.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { describe, it, expect } from "vitest";
import { lesserBoonOfIsis } from "./lesser-boon-of-isis.ts";
import { proveClassLockedBoon } from "../../../testing/class-locked-boon.ts";

/** @covers GlqhpkmflM-a1 */
describe("Lesser Boon of Isis — Class Locked", () => {
  proveClassLockedBoon(lesserBoonOfIsis);
});

/** @covers GlqhpkmflM-a2 */
it("empowers the next Spell by three and consumes the bonus only on activation", () => {
  const { p, q, game, other, object, pay, pass, bestow } = pantheon(lesserBoonOfIsis, {
    reserve: 6,
    zones: { hand: [fireball, fireball] },
  });
  const barrier = q.card(pantheonBarrier);
  bestow(2);
  expect(game.state.players[p.id]!.states.empower).toBe(3);
  const cast = (cost: number) =>
    p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
      reservePayment: pay(cost),
      targets: { "target-1": [q.card(other).objectId] },
    });
  expect(() => cast(1)).toThrow();
  expect(game.state.players[p.id]!.states.empower).toBe(3);
  for (const remaining of [2, 1]) {
    cast(2);
    pass();
    expect(object(barrier).counters.durability).toBe(remaining);
  }
});

/** @covers GlqhpkmflM-a3 */
for (const level of [2, 3])
  it(`draws into memory for a level-three level-up only, incoming level ${level}`, () => {
    const next = lineageTestChampion("Pantheon Fixture", level);
    const { game, p, bestow, pass } = pantheon(lesserBoonOfIsis, {
      level: level - 1,
      reserve: 2,
      zones: { "material-deck": [next], memory: copies(2) },
    });
    bestow(2);
    expect(p.zone("memory")).toHaveLength(4);
    advanceToPhase(game, p.id, "materialize", game.state.turn.number);
    const deck = p.zone("main-deck");
    p.materialize(next);
    pass();
    const gained = level === 3 ? 1 : 0;
    expect(p.zone("memory")).toHaveLength(4 - level + gained);
    expect(p.zone("main-deck")).toEqual(deck.slice(gained));
    if (gained) expect(p.zone("memory").at(-1)).toEqual(deck[0]);
  });
