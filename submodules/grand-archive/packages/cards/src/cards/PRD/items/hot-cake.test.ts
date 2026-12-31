import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { hotCake } from "./hot-cake.ts";
import { it, expect } from "vitest";

/** @covers FqFdOEOTbJ-a1 */
for (const enemy of [true, false])
  for (const accept of [true, false])
    it(`sacrifices to enhance only the entering ally's next attack, enemy=${enemy}, paid=${accept}`, () => {
      const { game, p, q, object } = cardScenario(hotCake, {
        firstPlayer: enemy ? "playerTwo" : "playerOne",
        zones: { field: [hotCake, giantTortoise], hand: [blitzMage, ...copies(3)] },
        opponent: { hand: [blitzMage, ...copies(3)], field: [giantTortoise] },
      });
      const actor = enemy ? q : p,
        hero = (enemy ? p : q).zone("field")[0]!,
        ally = actor.card(blitzMage),
        item = p.card(hotCake);
      actor.activate(ally, {
        reservePayment: actor
          .cards(woodlandSquirrels)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
      passEffectsStack(game);
      expect(currentDecision(game)?.playerId).toBe(p.id);
      answerDecision(game, "resolve-optional-effect", accept);
      passEffectsStack(game);
      expect(object(item).zone).toBe(accept ? "graveyard" : "field");
      actor.declareAttack(giantTortoise, hero);
      game.resolveCombatWithoutRetaliation();
      expect(object(hero).damage).toBe(1);
      actor.declareAttack(ally, hero);
      game.resolveCombatWithoutRetaliation();
      expect(object(hero).damage).toBe(accept ? 7 : 4);
    });
