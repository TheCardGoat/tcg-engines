import {
  answerDecision,
  passEffectsStack,
  declareResolvedAttack,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { drenchingFinish } from "./drenching-finish.ts";
import { it, expect } from "vitest";

/** @covers en3DD836cp-a1 */
for (const matching of [true, false])
  for (const kill of [false, true])
    for (const self of [true, false])
      it(`mills the chosen player only for a class kill, matching=${matching}, kill=${kill}, self=${self}`, () => {
        const { p, q, game, pay } = cardScenario(drenchingFinish, {
          matching,
          reserve: 2,
          zones: { hand: [drenchingFinish], "main-deck": copies(6) },
          opponent: { field: [blitzMage, giantTortoise], "main-deck": copies(6) },
        });
        const hero = p.zone("field")[0]!,
          foe = q.card(kill ? blitzMage : giantTortoise),
          target = self ? p : q;
        const deck = target.zone("main-deck");
        p.activate(drenchingFinish, { reservePayment: pay(2), attackAttackerId: hero.objectId });
        passEffectsStack(game);
        declareResolvedAttack(game, hero.objectId, foe.objectId, "Drenching Finish attack");
        if (kill && matching) {
          advanceCombatToTrigger(game, "en3DD836cp-a1");
          answerDecision(game, "announce-triggered-ability", {
            targets: { "target-player": [target.id] },
          });
          passEffectsStack(game);
        }
        game.resolveCombatWithoutRetaliation();
        expect(target.zone("main-deck")).toEqual(deck.slice(kill && matching ? 3 : 0));
        expect((self ? q : p).zone("main-deck")).toHaveLength(6);
      });
