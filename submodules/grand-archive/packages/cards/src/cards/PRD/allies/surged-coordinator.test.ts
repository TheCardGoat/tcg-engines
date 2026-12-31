import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fulguriteCoordinator } from "./fulgurite-coordinator.ts";
import { chargeStatic } from "../actions/charge-static.ts";
import { surgedCoordinator } from "./surged-coordinator.ts";
import { it, expect } from "vitest";

/** @covers 6eWmfzAmWr-a1 */
for (const matching of [false, true])
  for (const [level, n] of [
    [1, 1],
    [2, 1],
    [3, 2],
    [5, 1],
  ] as const)
    it(`uses level and other friendly objects with static counters, class=${matching}, level=${level}, objects=${n}`, () => {
      const { p, game, pay, object } = cardScenario(surgedCoordinator, {
        level,
        matching,
        reserve: 6,
        zones: {
          hand: [surgedCoordinator, chargeStatic, ...copies(n, fulguriteCoordinator)],
          field: [giantTortoise],
        },
      });
      for (const ref of p.cards(fulguriteCoordinator)) {
        p.activate(ref, { reservePayment: pay(1) });
        passEffectsStack(game);
        expect(object(ref).counters.static).toBe(1);
      }
      const first = p.cards(fulguriteCoordinator)[0]!;
      p.activate(chargeStatic, {
        targets: { "target-1": [first.objectId] },
        reservePayment: pay(2),
      });
      passEffectsStack(game);
      expect(object(first).counters.static).toBe(1 + level);
      const source = p.card(surgedCoordinator);
      p.activate(source, { reservePayment: pay(2) });
      passEffectsStack(game);
      expect(object(source).zone).toBe("field");
      expect(object(source).counters.static ?? 0).toBe(matching ? Math.max(0, level + n - 3) : 0);
    });
