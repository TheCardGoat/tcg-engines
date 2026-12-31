import { pantheon } from "../../../testing/pantheon.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { pantheonBarrier } from "../../PP1/tokens/pantheon-barrier.ts";
import { voltaicSphere } from "../../FTC/actions/voltaic-sphere.ts";
import { lesserBoonOfPermeation } from "./lesser-boon-of-permeation.ts";
import { it, expect } from "vitest";

/** @covers woez6MYh46-a1 */
for (const friendly of [true, false])
  it(`mills only for its own Barrier, friendly damage=${friendly}`, () => {
    const { game, p, q, other, hero, object, pass, pay, bestow } = pantheon(
      lesserBoonOfPermeation,
      { reserve: 4, zones: { hand: [voltaicSphere] } },
    );
    bestow(2);
    const barrier = (friendly ? p : q).card(pantheonBarrier);
    const deck = p.zone("main-deck"),
      theirs = q.zone("main-deck");
    p.activate(voltaicSphere, {
      reservePayment: pay(2),
      targets: { "target-1": [(friendly ? hero : q.card(other)).objectId] },
    });
    expect(object(barrier).counters.durability).toBe(6);
    pass();
    expect(object(barrier).counters.durability).toBe(3);
    expect(p.zone("main-deck")).toEqual(deck.slice(friendly ? 3 : 0));
    expect(
      p
        .cards(woodlandSquirrels, { zone: "graveyard" })
        .map((c) => c.objectId)
        .sort(),
    ).toEqual(
      deck
        .slice(0, friendly ? 3 : 0)
        .map((c) => c.objectId)
        .sort(),
    );
    expect(q.zone("main-deck")).toEqual(theirs);
    expect(game.state.decision).toBeNull();
  });
