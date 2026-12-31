import { passEffectsStack, declareResolvedAttack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { temperedSteel } from "../../DOA/actions/tempered-steel.ts";
import { fastCure } from "../../P23/actions/fast-cure.ts";
import { ravishingFinale } from "./ravishing-finale.ts";
import { it, expect } from "vitest";

/** @covers jlgx72rfgv-a1 */
/** @covers jlgx72rfgv-a2 */
for (const name of ["Nico", "Other"])
  for (const defender of ["champion", "ally"])
    for (const prior of [true, false])
      it(`pays two Floating Memory cards and mills twice the champion's current damage after a Nico hit, lineage=${name}, target=${defender}, prior=${prior}`, () => {
        const { p, q, game, object, pay } = cardScenario(ravishingFinale, {
          name,
          reserve: 3,
          zones: {
            hand: [ravishingFinale],
            graveyard: [fastCure, temperedSteel, giantTortoise],
            field: [galesMare],
          },
          opponent: { field: [giantTortoise], graveyard: [fastCure], "main-deck": copies(20) },
        });
        const hero = p.zone("field")[0]!,
          foe = q.zone("field")[0]!,
          target = defender === "ally" ? q.card(giantTortoise) : foe;
        if (prior) {
          p.declareAttack(galesMare, foe);
          game.resolveCombatWithoutRetaliation();
        }
        const first = p.card(fastCure),
          second = p.card(temperedSteel),
          source = p.card(ravishingFinale);
        const use = (refs: (typeof first)[]) =>
          p.activate(source, {
            attackAttackerId: hero.objectId,
            reservePayment: pay(3),
            costSelections: [refs.map((c) => c.objectId)],
          });
        const before = game.state;
        for (const invalid of [
          [first],
          [first, first],
          [first, q.card(fastCure)],
          [first, p.card(giantTortoise)],
        ]) {
          expect(() => use(invalid)).toThrow();
          expect(game.state).toEqual(before);
        }
        use([first, second]);
        for (const ref of [first, second]) expect(object(ref).zone).toBe("banishment");
        passEffectsStack(game);
        declareResolvedAttack(game, hero.objectId, target.objectId, "Ravishing Finale");
        expect(q.zone("main-deck")).toHaveLength(20);
        game.resolveCombatWithoutRetaliation();
        const damage = (prior ? 2 : 0) + (defender === "champion" ? 6 : 0);
        expect(object(foe).damage).toBe(damage);
        expect(q.zone("main-deck")).toHaveLength(
          20 - (name === "Nico" && defender === "champion" ? damage * 2 : 0),
        );
      });
