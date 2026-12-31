import { advanceToMain, advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { lesserBoonOfTimesPassage } from "./lesser-boon-of-times-passage.ts";
import { it, expect } from "vitest";

/** @covers ZRmjF8O3rf-a1 */
it("draws into memory on only the first two friendly recollections", () => {
  const { p, q, game, bestow } = pantheon(lesserBoonOfTimesPassage, { reserve: 8 });
  bestow(8);
  for (const bonus of [true, true, false]) {
    advanceToMain(game, q.id);
    const deck = p.zone("main-deck");
    advanceToPhase(game, p.id, "recollection");
    const memory = p.zone("memory");
    expect(game.state.stack.length).toBe(bonus ? 1 : 0);
    passEffectsStack(game);
    expect(p.zone("memory")).toEqual(bonus ? [...memory, deck[0]] : memory);
    advanceToMain(game, p.id);
    expect(p.zone("main-deck")).toEqual(deck.slice(bonus ? 2 : 1));
    expect(p.zone("memory")).toEqual([]);
  }
});
