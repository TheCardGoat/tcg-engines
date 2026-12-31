import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { astralSeal } from "../../P26/actions/astral-seal.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { grandCrusadersRing } from "../../DOA/items/grand-crusaders-ring.ts";
import { feuAwakening } from "./feu-awakening.ts";
import { it, expect } from "vitest";

/** @covers 0rKmarZ8QN-a2 */
for (const bonus of [true, false])
  for (const n of [0, 1, 2])
    it(`discards hand and memory before choosing omens and protects new activations for the turn, Ciel=${bonus}, chosen=${n}`, () => {
      const { game, p, q, object } = cardScenario(feuAwakening, {
        name: bonus ? "Ciel" : "Other",
        zones: {
          field: [grandCrusadersRing],
          hand: [feuAwakening, giantTortoise],
          memory: [blitzMage],
          graveyard: [nascentBlast],
          "main-deck": copies(3),
        },
        opponent: { hand: [astralSeal, ...copies(3)] },
      });
      const hand = p.card(giantTortoise),
        memory = p.card(blitzMage),
        grave = p.card(nascentBlast),
        squirrel = p.zone("main-deck")[0]!;
      p.activate(feuAwakening);
      passEffectsStack(game);
      if (bonus) {
        expect([hand, memory, grave].map((c) => object(c).zone)).toEqual([
          "graveyard",
          "graveyard",
          "graveyard",
        ]);
        expect(() =>
          answerDecision(game, "resolve-effect-choice", [
            hand.objectId,
            memory.objectId,
            grave.objectId,
          ]),
        ).toThrow();
        answerDecision(game, "resolve-effect-choice", [hand.objectId, memory.objectId].slice(0, n));
        passEffectsStack(game);
        for (const [index, c] of [hand, memory].entries()) {
          expect(object(c).zone).toBe(index < n ? "banishment" : "graveyard");
          expect(object(c).counters.omen ?? 0).toBe(Number(index < n));
        }
      } else expect([hand, memory].map((c) => object(c).zone)).toEqual(["hand", "memory"]);
      p.activateAbility(grandCrusadersRing, "2gv7DC0KID-a2");
      passEffectsStack(game);
      p.activate(squirrel);
      p.pass();
      q.activate(astralSeal, {
        targets: { "target-stack-item": [game.state.stack[0]!.id] },
        reservePayment: q
          .cards(woodlandSquirrels)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
      passEffectsStack(game);
      expect(object(squirrel).zone).toBe(bonus ? "field" : "banishment");
    });
