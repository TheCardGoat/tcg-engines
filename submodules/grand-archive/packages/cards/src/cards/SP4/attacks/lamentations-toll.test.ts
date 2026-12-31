import { omenScenario } from "../../../testing/omen-scenario.ts";
import { passEffectsStack, declareResolvedAttack } from "../../../testing/decisions.ts";
import { invertedPyroslash } from "../../PTM/attacks/inverted-pyroslash.ts";
import { recklessSlash } from "../../DEMO22/attacks/reckless-slash.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { lamentationsToll } from "./lamentations-toll.ts";
import { it, expect } from "vitest";

/** @covers 1t3dvor61i-a1 */
for (const level of [1, 2])
  for (const marked of [true, false])
    for (const extra of [true, false])
      it(`takes the highest power among own omens, level=${level}, marked=${marked}, attackCard=${extra}`, () => {
        const { game, object, activateFor, hero, foe } = omenScenario(
          lamentationsToll,
          [nascentBlast, giantTortoise, ...(extra ? [recklessSlash] : [])],
          {
            marked,
            level,
            reserve: 5,
            zones: { hand: [lamentationsToll] },
            opponent: { banishment: [invertedPyroslash] },
          },
        );
        activateFor(lamentationsToll, 4, { attackAttackerId: hero.objectId });
        passEffectsStack(game);
        declareResolvedAttack(game, hero.objectId, foe.objectId, "resolve Lamentation's Toll");
        game.resolveCombatWithoutRetaliation();
        expect(object(foe).damage).toBe(3 + (level === 2 && marked ? (extra ? 3 : 1) : 0));
      });
