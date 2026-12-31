import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { lavasoulTiger } from "../../AMB/allies/lavasoul-tiger.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { livelyChorale } from "./lively-chorale.ts";

/** @covers x1c9ob6jva-a2 */
describe("Lively Chorale — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: livelyChorale });
});

/** @covers x1c9ob6jva-a1 */
for (const animal of [true, false])
  it(`grants life only to our Animal or Beast for this turn, Animal=${animal}`, () => {
    const { game, p, q, stat, pay, activateFor } = cardScenario(livelyChorale, {
      reserve: 3,
      zones: {
        field: [giantTortoise, lavasoulTiger, blitzMage],
        hand: [livelyChorale],
        "main-deck": copies(4),
      },
      opponent: { field: [giantTortoise], "main-deck": copies(4) },
    });
    const target = p.card(animal ? giantTortoise : lavasoulTiger),
      life = animal ? 6 : 5;
    for (const bad of [q.card(giantTortoise), p.card(blitzMage), p.zone("field")[0]!])
      expect(() =>
        p.activate(livelyChorale, {
          targets: { "target-1": [bad.objectId] },
          reservePayment: pay(2),
        }),
      ).toThrow();
    activateFor(livelyChorale, 2, { targets: { "target-1": [target.objectId] } });
    passEffectsStack(game);
    expect(stat(target, "life")).toBe(life + 3);
    advanceToMain(game, q.id);
    expect(stat(target, "life")).toBe(life);
  });
