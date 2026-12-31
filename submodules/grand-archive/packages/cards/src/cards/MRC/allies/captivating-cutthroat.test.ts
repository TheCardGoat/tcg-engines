import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { captivatingCutthroat } from "./captivating-cutthroat.ts";
import { it, expect } from "vitest";

/** @covers 7lh9v2214u-a1 */
for (const matching of [true, false])
  it(`grants both a power bonus and a self-damage attack trigger under Class Bonus, matching=${matching}`, () => {
    const { game, p, q, object, stat } = cardScenario(captivatingCutthroat, {
      matching,
      zones: { field: [captivatingCutthroat, giantTortoise] },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      ally = p.card(captivatingCutthroat);
    expect(stat(ally, "power")).toBe(matching ? 3 : 2);
    p.declareAttack(giantTortoise, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(hero).damage).toBe(0);
    p.declareAttack(ally, foe);
    expect(object(hero).damage).toBe(0);
    passEffectsStack(game);
    expect(object(hero).damage).toBe(Number(matching));
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(matching ? 4 : 3);
  });
