import {
  advanceToMain,
  passEffectsStack,
  declareResolvedAttack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { recklessSlash } from "../../DEMO22/attacks/reckless-slash.ts";
import { overlordMkIii } from "../../EVP/allies/overlord-mk-iii.ts";
import { nimbleCourtAssassin } from "../../RDO/allies/nimble-court-assassin.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { vaingloryRetribution } from "./vainglory-retribution.ts";
import { it, expect } from "vitest";

/** @covers qtzsekkjn3-a1 */
/** @covers qtzsekkjn3-a2 */
for (const vanitas of [true, false])
  for (const level of [1, 2])
    for (const damage of [3, 4, 5])
      it(`checks Vanitas and level two, prevents up to four combat damage and boosts the next unarmed attack, bonus=${vanitas}, level=${level}, damage=${damage}`, () => {
        const attacker =
          damage === 3 ? blitzMage : damage === 4 ? nimbleCourtAssassin : overlordMkIii;
        const { game, p, q, activateFor, object, pay } = cardScenario(vaingloryRetribution, {
          firstPlayer: "playerTwo",
          level,
          name: vanitas ? "Vanitas" : "Other",
          reserve: 7,
          zones: { hand: [vaingloryRetribution, recklessSlash], "main-deck": copies(2) },
          opponent: { field: [attacker] },
        });
        const hero = p.zone("field")[0]!,
          foe = q.zone("field")[0]!;
        q.declareAttack(attacker, hero);
        q.pass();
        activateFor(vaingloryRetribution, vanitas && level >= 2 ? 2 : 4);
        passEffectsStack(game);
        game.resolveCombatWithoutRetaliation();
        expect(object(hero).damage).toBe(damage <= 4 ? 0 : damage);
        advanceToMain(game, p.id);
        p.activate(recklessSlash, { attackAttackerId: hero.objectId, reservePayment: pay(2) });
        passEffectsStack(game);
        declareResolvedAttack(game, hero.objectId, foe.objectId, "make an unarmed attack");
        game.resolveCombatWithoutRetaliation();
        expect(object(foe).damage).toBe(damage <= 4 ? 3 + damage : 3);
      });
