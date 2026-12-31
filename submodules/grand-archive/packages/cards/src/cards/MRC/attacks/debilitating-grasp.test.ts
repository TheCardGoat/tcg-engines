import {
  advanceToMain,
  passEffectsStack,
  declareResolvedAttack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { debilitatingGrasp } from "./debilitating-grasp.ts";
import { it, expect } from "vitest";

/** @covers wbsmks4etk-a1 */
/** @covers wbsmks4etk-a2 */
for (const bonus of [true, false])
  for (const champion of [true, false])
    it(`the hit champion inherits a first-activation tax each turn, class=${bonus}, champion=${champion}`, () => {
      const { game, p, q, pay, object, activateFor } = cardScenario(debilitatingGrasp, {
        matching: bonus,
        reserve: 6,
        zones: { hand: [debilitatingGrasp, blitzMage], "main-deck": copies(4) },
        opponent: {
          field: [giantTortoise],
          hand: [...copies(3, blitzMage), ...copies(11)],
          "main-deck": copies(5),
        },
      });
      const hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!,
        source = p.card(debilitatingGrasp),
        hit = bonus && champion;
      p.activate(source, { attackAttackerId: hero.objectId, reservePayment: pay(2) });
      passEffectsStack(game);
      declareResolvedAttack(
        game,
        hero.objectId,
        (champion ? foe : q.card(giantTortoise)).objectId,
        "resolve Grasp",
      );
      game.resolveCombatWithoutRetaliation();
      expect(object(source).zone).toBe(hit ? "inner-lineage" : "graveyard");
      if (hit) expect(object(source).hostId).toBe(foe.objectId);
      activateFor(blitzMage, 3);
      passEffectsStack(game);
      const play = (taxed: boolean) => {
        const card = q.cards(blitzMage, { zone: "hand" })[0]!;
        const payment = (n: number) =>
          q
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const before = game.state;
        expect(() => q.activate(card, { reservePayment: payment(taxed ? 3 : 4) })).toThrow();
        expect(game.state).toEqual(before);
        q.activate(card, { reservePayment: payment(taxed ? 4 : 3) });
        passEffectsStack(game);
        expect(object(card).zone).toBe("field");
      };
      advanceToMain(game, q.id);
      play(hit);
      play(false);
      advanceToMain(game, q.id, game.state.turn.number);
      play(hit);
    });
