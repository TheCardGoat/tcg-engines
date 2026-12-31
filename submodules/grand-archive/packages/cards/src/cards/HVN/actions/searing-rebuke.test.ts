import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { evasiveManeuvers } from "../../P24/actions/evasive-maneuvers.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { searingRebuke } from "./searing-rebuke.ts";
import { proveUnitDamagePrevention } from "../../../testing/unit-damage-prevention.ts";

/** @covers hdvpug4d5m-a1 */
describe("searingRebuke prevention", () => {
  proveUnitDamagePrevention({ card: searingRebuke, cost: 2, capacity: 3, ownChampion: true });
});

/** @covers hdvpug4d5m-a2 */
for (const matching of [true, false])
  it(`announces a new opposing champion target for each prevention by this shield only, matching=${matching}`, () => {
    const f = cardScenario(searingRebuke, {
      matching,
      reserve: 12,
      zones: {
        field: [giantTortoise],
        hand: [searingRebuke, evasiveManeuvers, ...damageSpells(1, 1, 2, "unpreventable", 1)],
      },
      opponent: { field: [blitzMage] },
    });
    const { game, p, q, object, activateFor } = f,
      hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      ally = p.card(giantTortoise);
    activateFor(searingRebuke, 2);
    passEffectsStack(game);
    activateFor(evasiveManeuvers, 1, { targets: { "target-1": [ally.objectId] } });
    passEffectsStack(game);
    dealSpellDamage(f, ally, 1);
    expect(game.state.decision).toBeNull();
    dealSpellDamage(f, hero, "unpreventable");
    expect(game.state.decision).toBeNull();
    expect(object(hero).damage).toBe(2);
    for (const [index, n] of ([1, 2, 1] as const).entries()) {
      dealSpellDamage(f, hero, n);
      if (matching && index < 2) {
        announceTrigger(game, [foe], [[hero], [q.card(blitzMage)]]);
        expect(object(foe).damage).toBe(index * 3);
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      expect(object(foe).damage).toBe(matching ? 3 * Math.min(index + 1, 2) : 0);
      expect(object(hero).damage).toBe(index < 2 ? 2 : 3);
    }
  });
