import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { cruxSight } from "../../DOA/actions/crux-sight.ts";
import { luminousQuartz } from "../../P25/weapons/luminous-quartz.ts";
import { lorraineCruxKnight } from "../../DOA/champions/lorraine-crux-knight.ts";
import { iridescentResurgence } from "./iridescent-resurgence.ts";
import { it, expect } from "vitest";

/** @covers fK1IQGsUeh-a1 */
for (const zone of ["banishment", "graveyard"] as const)
  it(`returns only our eligible Crux card from ${zone} to memory`, () => {
    const { game, p, q, pay, object, activateFor } = cardScenario(iridescentResurgence, {
      reserve: 3,
      zones: {
        hand: [iridescentResurgence],
        banishment: [
          lorraineCruxKnight,
          luminousQuartz,
          ...(zone === "banishment" ? [cruxSight] : []),
        ],
        graveyard: [giantTortoise, ...(zone === "graveyard" ? [cruxSight] : [])],
      },
      opponent: { graveyard: [cruxSight] },
    });
    const target = p.card(cruxSight);
    for (const wrong of [
      q.card(cruxSight),
      p.card(lorraineCruxKnight),
      p.card(luminousQuartz),
      p.card(giantTortoise),
    ])
      expect(() =>
        p.activate(iridescentResurgence, {
          targets: { "target-card": [wrong.objectId] },
          reservePayment: pay(2),
        }),
      ).toThrow();
    activateFor(iridescentResurgence, 2, { targets: { "target-card": [target.objectId] } });
    passEffectsStack(game);
    expect(object(target).zone).toBe("memory");
    expect(p.zone("memory")).toContainEqual(target);
    expect(q.zone("memory")).toHaveLength(0);
  });
