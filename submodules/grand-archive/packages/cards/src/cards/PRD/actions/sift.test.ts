import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { sift } from "./sift.ts";
import { it, expect } from "vitest";

/** @covers Qx0kV7SbsN-a1 */
for (const count of [0, 1, 2, 4])
  it(`mills before drawing into memory and loses if there is no second card, deck=${count}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(sift, {
      reserve: 3,
      zones: {
        hand: [sift],
        "main-deck": [blitzMage, giantTortoise, ...copies(2)].slice(0, count),
      },
    });
    const deck = p.zone("main-deck");
    activateFor(sift, 2);
    passEffectsStack(game);
    if (deck[0]) expect(object(deck[0]).zone).toBe("graveyard");
    if (deck[1]) expect(object(deck[1]).zone).toBe("memory");
    expect(game.state.winnerIds).toEqual(count < 2 ? [q.id] : []);
    expect(p.zone("main-deck")).toEqual(deck.slice(2));
  });
