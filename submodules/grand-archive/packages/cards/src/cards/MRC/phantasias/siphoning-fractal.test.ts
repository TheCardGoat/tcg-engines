import { damageScenario } from "../../../testing/damage-scenario.ts";
import { removeAllies } from "../../../testing/entry-condition-response.ts";
import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { siphoningFractal } from "./siphoning-fractal.ts";
import { it, expect } from "vitest";

/** @covers j43qiwqjt0-a1 */
for (const branch of ["friendly", "opposing", "banished"])
  it(`damages the opposing champion and recovers for a death on either side, ${branch}`, () => {
    const kill = removeAllies(
      branch === "opposing" ? "opponent" : "controller",
      branch === "banished" ? "banish-object" : "destroy",
    );
    const { game, p, q, object } = damageScenario(siphoningFractal, 4, {
      zones: { field: [siphoningFractal, giantTortoise], hand: [kill] },
      opponent: { field: [giantTortoise] },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    p.activate(kill);
    passEffectsStack(game);
    if (branch !== "banished") {
      announceTrigger(game, [foe], [[hero], [q.card(giantTortoise)]]);
      passEffectsStack(game);
    }
    expect(object(foe).damage).toBe(branch === "banished" ? 0 : 1);
    expect(object(hero).damage).toBe(branch === "banished" ? 4 : 3);
  });
