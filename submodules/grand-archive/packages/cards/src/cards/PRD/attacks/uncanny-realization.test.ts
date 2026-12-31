import { attackScenario } from "../../../testing/attack-scenario.ts";
import { overchargedDroid } from "../allies/overcharged-droid.ts";
import { harvesterMkIi } from "../../MRC/allies/harvester-mk-ii.ts";
import { describe, it, expect } from "vitest";
import { uncannyRealization } from "./uncanny-realization.ts";
import { proveCommandAttack } from "../../../testing/command-attack.ts";

/** @covers Nr5GpfLNrh-a1 */
describe("Uncanny Realization — Command", () => {
  proveCommandAttack({ card: uncannyRealization, automaton: true });
});

/** @covers Nr5GpfLNrh-a2 */
for (const unique of [true, false])
  it(`boosts only the Unique Automaton performing the attack, unique=${unique}`, () => {
    const { game, p, attack, stat, object, foe } = attackScenario(uncannyRealization, 1, {
      zones: { field: [harvesterMkIi, overchargedDroid] },
    });
    const named = p.card(harvesterMkIi),
      ordinary = p.card(overchargedDroid);
    attack(foe, unique ? named : ordinary);
    expect(stat(named, "power")).toBe(unique ? 3 : 1);
    expect(stat(ordinary, "power")).toBe(2);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(unique ? 6 : 5);
    expect(stat(named, "power")).toBe(1);
  });
