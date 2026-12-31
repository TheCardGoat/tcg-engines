import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { impactHammer } from "./impact-hammer.ts";
import { proveConditionalWeaponPower } from "../../../testing/conditional-weapon-power.ts";

/** @covers chsbalegbs-a1 */
describe("Impact Hammer Class Bonus", () => {
  for (const classBonus of [false, true])
    proveConditionalWeaponPower({
      card: impactHammer,
      classBonus,
      withAlly: false,
      targetAlly: false,
      expectedDamage: 2 + Number(classBonus),
    });
});

/** @covers chsbalegbs-a2 */
for (const matching of [true, false])
  for (const wield of [true, false])
    it(`deals three to the wielder independently of the power bonus, class=${matching}, using Hammer=${wield}`, () => {
      const { game, p, q, object } = cardScenario(impactHammer, {
        matching,
        zones: { field: [impactHammer, trainingSword] },
      });
      const hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!,
        weapon = p.card(wield ? impactHammer : trainingSword);
      p.declareAttack(hero, foe, { weaponIds: [weapon.objectId] });
      passEffectsStack(game);
      expect(object(hero).damage).toBe(wield ? 3 : 0);
      expect(object(foe).damage).toBe(0);
      game.resolveCombatWithoutRetaliation();
      expect(object(hero).damage).toBe(wield ? 3 : 0);
      expect(object(foe).damage).toBe(wield ? (matching ? 3 : 2) : 1);
    });
