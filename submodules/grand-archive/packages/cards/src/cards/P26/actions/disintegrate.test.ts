import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { tonicOfRemembrance } from "../../MRC/items/tonic-of-remembrance.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { disintegrate } from "./disintegrate.ts";
import { proveClassBonusEfficiency } from "../../../testing/class-bonus-efficiency.ts";

/** @covers FhbVHkHQRb-a1 */
describe("disintegrate — Class Bonus Efficiency", () => {
  proveClassBonusEfficiency({ card: disintegrate, printedCost: 8, targetAlly: true });
});

/** @covers FhbVHkHQRb-a2 */
for (const ally of [true, false])
  it(`destroys an ally or regalia regardless of controller, ally=${ally}`, () => {
    const { game, p, q, object, pay } = cardScenario(disintegrate, {
      reserve: 8,
      zones: { hand: [disintegrate], field: [trainingSword] },
      opponent: { field: [giantTortoise, tonicOfRemembrance] },
    });
    const sword = p.card(trainingSword),
      unit = q.card(giantTortoise);
    const cast = (c: typeof unit) =>
      p.activate(disintegrate, { targets: { "target-1": [c.objectId] }, reservePayment: pay(8) });
    for (const bad of [q.card(tonicOfRemembrance), q.zone("field")[0]!])
      expect(() => cast(bad)).toThrow();
    cast(ally ? unit : sword);
    expect(object(unit).zone).toBe("field");
    passEffectsStack(game);
    expect(object(unit).zone).toBe(ally ? "graveyard" : "field");
    expect(object(sword).zone).toBe(ally ? "field" : "banishment");
  });
