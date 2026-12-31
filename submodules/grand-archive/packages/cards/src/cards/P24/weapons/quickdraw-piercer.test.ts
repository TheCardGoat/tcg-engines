import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { reduceToAsh } from "../actions/reduce-to-ash.ts";
import { describe, it, expect } from "vitest";
import { quickdrawPiercer } from "./quickdraw-piercer.ts";
import { proveGunMustBeLoaded } from "../../../testing/gun-loaded.ts";

/** @covers j4f15joh30-a1 */
describe("Quickdraw Piercer — Gun", () => {
  proveGunMustBeLoaded(quickdrawPiercer);
});

/** @covers j4f15joh30-a2 */
for (const matching of [true, false])
  it(`draws for the banished Gun's controller only with Class Bonus, matching=${matching}`, () => {
    const { game, p, q, object, pay } = cardScenario(quickdrawPiercer, {
      matching,
      reserve: 3,
      zones: {
        field: [quickdrawPiercer],
        hand: [reduceToAsh],
        "main-deck": [giantTortoise, blitzMage],
      },
      opponent: { "main-deck": [giantTortoise] },
    });
    const gun = p.card(quickdrawPiercer),
      [top, next] = p.zone("main-deck");
    p.activate(reduceToAsh, { reservePayment: pay(3), targets: { "target-1": [gun.objectId] } });
    p.pass();
    q.pass();
    expect(object(gun).zone).toBe("banishment");
    expect(object(top!).zone).toBe("main-deck");
    passEffectsStack(game);
    expect(object(top!).zone).toBe(matching ? "hand" : "main-deck");
    expect(object(next!).zone).toBe("main-deck");
    expect(q.zone("main-deck")).toHaveLength(1);
  });
