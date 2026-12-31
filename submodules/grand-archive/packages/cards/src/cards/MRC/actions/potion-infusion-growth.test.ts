import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { speedPotion } from "../../RDO/items/speed-potion.ts";
import { potionInfusionGrowth } from "./potion-infusion-growth.ts";
import { it, expect } from "vitest";

/** @covers 2898b1w1mv-a1 */
for (const level of [0, 1, 3])
  it(`puts age counters equal to level only on a successful rest, level=${level}`, () => {
    const { game, p, q, object, pay } = cardScenario(potionInfusionGrowth, {
      level,
      reserve: 4,
      zones: { hand: copies(2, potionInfusionGrowth), field: [trainingSword] },
      opponent: { field: [speedPotion] },
    });
    const potion = q.card(speedPotion);
    for (const action of p.cards(potionInfusionGrowth)) {
      const play = (ref: typeof potion) =>
        p.activate(action, { reservePayment: pay(2), targets: { "target-1": [ref.objectId] } });
      expect(() => play(p.card(trainingSword))).toThrow();
      play(potion);
      passEffectsStack(game);
      expect(object(potion).states.has("rested")).toBe(true);
      expect(object(potion).counters["named:age"] ?? 0).toBe(level);
    }
  });
