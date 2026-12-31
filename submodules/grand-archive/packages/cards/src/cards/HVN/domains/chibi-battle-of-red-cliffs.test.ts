import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { chibiBattleOfRedCliffs } from "./chibi-battle-of-red-cliffs.ts";
import { it, expect } from "vitest";

/** @covers 881gacexpv-a1 */
for (const own of [false, true])
  it(`charges each ally attack on either side but no champion attack, controller=${own}`, () => {
    const { game, p, q, object, pay } = cardScenario(chibiBattleOfRedCliffs, {
      reserve: 2,
      zones: {
        field: [trainingSword, galesMare, blitzMage, ...(own ? [chibiBattleOfRedCliffs] : [])],
      },
      opponent: { field: own ? [] : [chibiBattleOfRedCliffs] },
    });
    const hero = p.zone("field")[0]!,
      target = q.zone("field")[0]!;
    p.declareAttack(hero, target, { weaponIds: [p.card(trainingSword).objectId] });
    game.resolveCombatWithoutRetaliation();
    expect(p.zone("memory")).toHaveLength(0);
    for (const [i, ally] of [galesMare, blitzMage].entries()) {
      const before = game.state;
      expect(() => p.declareAttack(ally, target)).toThrow();
      expect(game.state).toEqual(before);
      p.declareAttack(ally, target, { reservePayment: pay(1) });
      expect(p.zone("memory")).toHaveLength(i + 1);
      game.resolveCombatWithoutRetaliation();
    }
    expect(object(target).damage).toBe(6);
  });
