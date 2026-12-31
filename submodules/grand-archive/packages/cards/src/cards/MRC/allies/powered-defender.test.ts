import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { powercell } from "../tokens/powercell.ts";
import { poweredDefender } from "./powered-defender.ts";
import { it, expect } from "vitest";

/** @covers z07nau5sw9-a1 */
/** @covers z07nau5sw9-a2 */
for (const level of [1, 2, 3])
  for (const matching of [false, true])
    it(`requires Taunt while awake and makes one Powercell per hit, level=${level}, matching=${matching}`, () => {
      const { game, p, q, object } = cardScenario(poweredDefender, {
        firstPlayer: "playerTwo",
        level,
        matching,
        definitions: [powercell],
        zones: { field: [poweredDefender] },
        opponent: { field: copies(3) },
      });
      const defender = p.card(poweredDefender),
        hero = p.zone("field")[0]!,
        [, a, b, c] = q.zone("field");
      const attackHero = () => q.declareAttack(a!, hero);
      if (level >= 2 && matching) {
        expect(attackHero).toThrow();
      } else {
        attackHero();
        game.resolveCombatWithoutRetaliation();
        expect(object(hero).damage).toBe(1);
      }
      expect(p.cards(powercell, { zone: "field" })).toHaveLength(0);
      for (const [i, attacker] of [b!, c!].entries()) {
        q.declareAttack(attacker, defender);
        game.resolveCombatWithoutRetaliation();
        expect(game.markedDamage(defender.objectId)).toBe(i + 1);
        expect(p.cards(powercell, { zone: "field" })).toHaveLength(i + 1);
      }
      expect(q.cards(powercell, { zone: "field" })).toHaveLength(0);
    });
