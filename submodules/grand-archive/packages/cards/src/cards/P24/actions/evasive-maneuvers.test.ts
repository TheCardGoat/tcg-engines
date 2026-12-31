import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { corsairCaptain } from "../../P25/allies/corsair-captain.ts";
import { evasiveManeuvers } from "./evasive-maneuvers.ts";
import { it, expect } from "vitest";

/** @covers 1n3gygojwk-a1 */
for (const ranger of [true, false])
  it(`prevents two damage and makes only a Ranger distant, Ranger=${ranger}`, () => {
    const ally = ranger ? corsairCaptain : giantTortoise;
    const f = cardScenario(evasiveManeuvers, {
      reserve: 4,
      zones: { field: [ally], hand: [evasiveManeuvers, ...damageSpells(1, 2)] },
    });
    const { game, p, object, activateFor } = f,
      target = p.card(ally);
    activateFor(evasiveManeuvers, 1, { targets: { "target-1": [target.objectId] } });
    passEffectsStack(game);
    expect(object(target).states.has("distant")).toBe(ranger);
    dealSpellDamage(f, target, 1);
    expect(game.markedDamage(target.objectId)).toBe(0);
    dealSpellDamage(f, target, 2);
    expect(game.markedDamage(target.objectId)).toBe(1);
  });
