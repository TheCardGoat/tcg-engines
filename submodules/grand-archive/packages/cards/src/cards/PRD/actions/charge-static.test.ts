import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { fulminatorRisingStorm } from "../weapons/fulminator-rising-storm.ts";
import { stormSlime } from "../../P24/allies/storm-slime.ts";
import { chargeStatic } from "./charge-static.ts";
import { it, expect } from "vitest";

/** @covers lOlMDYL2hc-a1 */
for (const level of [0, 1, 4])
  for (const weapon of [true, false])
    it(`adds LV static only to a controlled Arcane object, level=${level}, weapon=${weapon}`, () => {
      const { p, q, game, object, pay, activateFor } = cardScenario(chargeStatic, {
        level,
        reserve: 3,
        zones: { field: [stormSlime, fulminatorRisingStorm, trainingSword], hand: [chargeStatic] },
        opponent: { field: [stormSlime] },
      });
      const target = p.card(weapon ? fulminatorRisingStorm : stormSlime),
        before = object(target).counters.static ?? 0;
      for (const wrong of [q.card(stormSlime), p.card(trainingSword)])
        expect(() =>
          p.activate(chargeStatic, {
            reservePayment: pay(2),
            targets: { "target-1": [wrong.objectId] },
          }),
        ).toThrow();
      activateFor(chargeStatic, 2, { targets: { "target-1": [target.objectId] } });
      passEffectsStack(game);
      expect(object(target).counters.static ?? 0).toBe(before + level);
      expect(object(q.card(stormSlime)).counters.static ?? 0).toBe(0);
    });
