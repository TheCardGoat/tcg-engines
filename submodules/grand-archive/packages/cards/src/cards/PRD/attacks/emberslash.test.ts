import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { executionersSpear } from "../../P24/weapons/executioners-spear.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { emberslash } from "./emberslash.ts";
import { it, expect } from "vitest";

/** @covers 0xylS3OcNa-a1 */
/** @covers 0xylS3OcNa-a2 */
for (const matching of [true, false])
  for (const discard of [true, false])
    for (const armed of [false, true])
      it(`rests on activation, uses up to one weapon and offers a class discard on attack, class=${matching}, discard=${discard}, armed=${armed}`, () => {
        const { game, p, q, pay, object } = cardScenario(emberslash, {
          reserve: 2,
          matching,
          zones: {
            hand: [emberslash, giantTortoise],
            field: [trainingSword, executionersSpear],
            "main-deck": [fireball],
          },
        });
        const hero = p.zone("field")[0]!,
          target = q.zone("field")[0]!,
          sword = p.card(trainingSword),
          card = p.card(emberslash),
          fuel = p.card(giantTortoise);
        p.activate(card, { attackAttackerId: hero.objectId, reservePayment: pay(1) });
        expect(object(hero).states.has("rested")).toBe(true);
        passEffectsStack(game);
        const declare = (weapons: (typeof sword)[]) =>
          answerDecision(game, "declare-resolved-attack", {
            attackerId: hero.objectId,
            targetIds: [target.objectId],
            weaponIds: weapons.map((w) => w.objectId),
          });
        expect(() => declare([sword, p.card(executionersSpear)])).toThrow();
        declare(armed ? [sword] : []);
        passEffectsStack(game);
        if (matching) {
          answerDecision(game, "resolve-optional-effect", discard);
          if (discard) answerDecision(game, "resolve-effect-choice", [fuel.objectId]);
        }
        game.resolveCombatWithoutRetaliation();
        expect(object(fuel).zone).toBe(matching && discard ? "graveyard" : "hand");
        expect(p.zone("main-deck")).toHaveLength(matching && discard ? 0 : 1);
        expect(object(target).damage).toBe(armed ? 3 : 2);
        expect(object(sword).counters.durability).toBe(armed ? 1 : 2);
        expect(object(card).zone).toBe("graveyard");
      });
