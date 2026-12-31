import { attackScenario } from "../../../testing/attack-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { overchargedDroid } from "../../PRD/allies/overcharged-droid.ts";
import { harvesterMkIi } from "../allies/harvester-mk-ii.ts";
import { describe, it, expect } from "vitest";
import { eternalDirective } from "./eternal-directive.ts";
import { proveCommandAttack } from "../../../testing/command-attack.ts";

/** @covers WRDbeFfnar-a1 */
describe("Eternal Directive — Command", () => {
  proveCommandAttack({ card: eternalDirective, automaton: true });
});

/** @covers WRDbeFfnar-a2 */
for (const matching of [true, false])
  it(`places the buff on the commanded ally, class=${matching}`, () => {
    const { game, p, attack, hero, object, foe } = attackScenario(eternalDirective, 2, {
      matching,
      zones: { field: [overchargedDroid, harvesterMkIi] },
    });
    const ally = p.card(overchargedDroid);
    attack(foe, ally);
    passEffectsStack(game);
    expect(object(ally).counters.buff ?? 0).toBe(matching ? 1 : 0);
    for (const other of [hero, p.card(harvesterMkIi)])
      expect(object(other).counters.buff ?? 0).toBe(0);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(matching ? 6 : 5);
  });
