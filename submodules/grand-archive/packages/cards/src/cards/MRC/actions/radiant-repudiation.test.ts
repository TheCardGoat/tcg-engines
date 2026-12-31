import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { productionCrawldroid } from "../../PRD/allies/production-crawldroid.ts";
import { radiantRepudiation } from "./radiant-repudiation.ts";
import { it, expect } from "vitest";

/** @covers RO2CcBrILQ-a1 */
it("chooses both targets on activation and deals two on each successful prevention without a separate trigger", () => {
  const f = cardScenario(radiantRepudiation, {
    reserve: 10,
    zones: {
      hand: [radiantRepudiation, ...damageSpells("unpreventable", 2, 2, 1)],
      field: [productionCrawldroid, giantTortoise],
    },
  });
  const { p, q, game, object, pay, activateFor } = f,
    ally = p.card(productionCrawldroid),
    foe = q.zone("field")[0]!;
  const before = game.state;
  expect(() =>
    p.activate(radiantRepudiation, {
      reservePayment: pay(2),
      targets: { "target-1": [ally.objectId] },
    }),
  ).toThrow();
  expect(() =>
    p.activate(radiantRepudiation, {
      reservePayment: pay(2),
      targets: { "target-1": [p.card(giantTortoise).objectId], "target-2": [foe.objectId] },
    }),
  ).toThrow();
  expect(game.state).toEqual(before);
  activateFor(radiantRepudiation, 2, {
    targets: { "target-1": [ally.objectId], "target-2": [foe.objectId] },
  });
  passEffectsStack(game);
  dealSpellDamage(f, ally, "unpreventable");
  expect(object(foe).damage).toBe(0);
  for (const expected of [2, 4]) {
    dealSpellDamage(f, ally, 2);
    expect(game.markedDamage(ally.objectId)).toBe(2);
    expect(object(foe).damage).toBe(expected);
    expect(game.state.decision).toBeNull();
  }
  dealSpellDamage(f, ally, 1);
  expect(game.markedDamage(ally.objectId)).toBe(3);
  expect(object(foe).damage).toBe(4);
});
