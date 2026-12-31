import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { zephyr } from "../../DOA/actions/zephyr.ts";
import { fleetfootFilly } from "./fleetfoot-filly.ts";
import { it, expect } from "vitest";

/** @covers 1hrgshgthu-a1 */
for (const own of [false, true])
  it(`gains one buff when either player suppresses an object, own=${own}`, () => {
    const { p, q, game, object } = cardScenario(fleetfootFilly, {
      firstPlayer: own ? "playerOne" : "playerTwo",
      reserve: 2,
      zones: { field: [fleetfootFilly], hand: [zephyr] },
      opponent: { field: [giantTortoise], hand: [zephyr, ...copies(2)] },
    });
    const source = p.card(fleetfootFilly),
      actor = own ? p : q,
      target = q.card(giantTortoise);
    actor.activate(zephyr, {
      reservePayment: actor
        .cards(woodlandSquirrels)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      targets: { "target-1": [target.objectId] },
    });
    expect(object(source).counters.buff ?? 0).toBe(0);
    passEffectsStack(game);
    expect(object(target).zone).toBe("banishment");
    expect(object(source).counters.buff).toBe(1);
    advanceToPhase(game, actor.id, "end");
    passEffectsStack(game);
    expect(object(target).zone).toBe("field");
    expect(object(source).counters.buff).toBe(1);
  });
