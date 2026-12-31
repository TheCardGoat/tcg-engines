import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { wispsProtection } from "./wisps-protection.ts";
import { it, expect } from "vitest";

/** @covers OmWFVRUr8I-a1 */
for (const regalia of [0, 1, 2])
  it(`counts regalia on both fields and ignores the graveyard, field total=${regalia}`, () => {
    const f = cardScenario(wispsProtection, {
      reserve: 9,
      zones: {
        hand: [wispsProtection, ...damageSpells(2, 2, 2, 1)],
        field: [giantTortoise, ...copies(regalia > 0 ? 1 : 0, trainingSword)],
        graveyard: [trainingSword],
      },
      opponent: { field: copies(regalia === 2 ? 1 : 0, trainingSword) },
    });
    const { game, p, activateFor } = f,
      hero = p.zone("field")[0]!;
    activateFor(wispsProtection, 2, { targets: { "target-1": [hero.objectId] } });
    passEffectsStack(game);
    dealSpellDamage(f, hero, 2);
    dealSpellDamage(f, hero, 2);
    expect(game.markedDamage(hero.objectId)).toBe(0);
    dealSpellDamage(f, hero, 2);
    dealSpellDamage(f, hero, 1);
    expect(game.markedDamage(hero.objectId)).toBe(3 - regalia);
  });
