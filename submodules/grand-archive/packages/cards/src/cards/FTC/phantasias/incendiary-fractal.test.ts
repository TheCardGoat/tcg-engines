import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { incendiaryFractal } from "./incendiary-fractal.ts";
import { it, expect } from "vitest";

/** @covers igka5av43e-a1 */
for (const matching of [true, false])
  it(`requires an opposing ally and applies the correct class damage, matching=${matching}`, () => {
    const { game, p, q, activateFor } = cardScenario(incendiaryFractal, {
      matching,
      reserve: 5,
      zones: { hand: [incendiaryFractal], field: [giantTortoise] },
      opponent: { field: [giantTortoise, blitzMage] },
    });
    activateFor(incendiaryFractal, 4);
    passEffectsStack(game);
    const victim = q.card(giantTortoise);
    announceTrigger(
      game,
      [victim],
      [[p.card(giantTortoise)], [q.zone("field")[0]!], [victim, q.card(blitzMage)]],
    );
    passEffectsStack(game);
    expect(game.markedDamage(victim.objectId)).toBe(matching ? 4 : 2);
    expect(game.markedDamage(q.card(blitzMage).objectId)).toBe(0);
  });
