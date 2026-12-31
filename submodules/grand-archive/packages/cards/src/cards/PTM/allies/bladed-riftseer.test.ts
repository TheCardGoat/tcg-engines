import { cardScenario } from "../../../testing/card-scenario.ts";
import { shimmercloakAssassin } from "../../ALC/allies/shimmercloak-assassin.ts";
import { bladedRiftseer } from "./bladed-riftseer.ts";
import { it, expect } from "vitest";

/** @covers ZSYwzoUEdz-a1 */
for (const level of [0, 1, 2])
  it(`only attacks through Stealth with True Sight, level=${level}`, () => {
    const { p, q, game, object } = cardScenario(bladedRiftseer, {
      level,
      matching: false,
      zones: { field: [bladedRiftseer] },
      opponent: { field: [shimmercloakAssassin] },
    });
    const ally = p.card(bladedRiftseer),
      foe = q.card(shimmercloakAssassin);
    const attack = () => p.declareAttack(ally, foe);
    if (level === 0) {
      expect(attack).toThrow();
      p.declareAttack(ally, q.zone("field")[0]!);
    } else attack();
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).zone).toBe(level ? "graveyard" : "field");
    expect(object(q.zone("field")[0]!).damage).toBe(level ? 0 : 2);
  });
