import { attackScenario } from "../../../testing/attack-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { dauntlessAssault } from "./dauntless-assault.ts";
import { it, expect } from "vitest";

/** @covers ixIY36Ck37-a2 */
for (const bonus of [true, false])
  it(`wakes the attacker on declaration only for Mordred, bonus=${bonus}`, () => {
    const { game, attack, hero, object, foe } = attackScenario(dauntlessAssault, 3, {
      name: bonus ? "Mordred" : "Other",
    });
    attack();
    expect(object(hero).states.has("rested")).toBe(true);
    passEffectsStack(game);
    expect(object(hero).states.has("rested")).toBe(!bonus);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(4);
  });
