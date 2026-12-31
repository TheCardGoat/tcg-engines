import { damageScenario } from "../../../testing/damage-scenario.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { restorativeFlame } from "./restorative-flame.ts";
import { it, expect } from "vitest";

/** @covers ek7r2d7uz4-a1 */
for (const count of [0, 1, 2, 3])
  for (const damage of [3, 9])
    it(`recovers twice per selected Fire card up to three, chosen=${count}, damage=${damage}`, () => {
      const { game, p, q, object, activateFor } = damageScenario(restorativeFlame, damage, {
        reserve: 3,
        zones: { hand: [restorativeFlame], graveyard: [...copies(4, fireball), giantTortoise] },
        opponent: { graveyard: [fireball] },
      });
      const hero = p.zone("field")[0]!,
        options = p.cards(fireball);
      activateFor(restorativeFlame, 2);
      passEffectsStack(game);
      for (const wrong of [
        [q.card(fireball)],
        [p.card(giantTortoise)],
        [options[0]!, options[0]!],
        options,
      ])
        expect(() =>
          answerDecision(
            game,
            "resolve-effect-choice",
            wrong.map((r) => r.objectId),
          ),
        ).toThrow();
      answerDecision(
        game,
        "resolve-effect-choice",
        options.slice(0, count).map((r) => r.objectId),
      );
      passEffectsStack(game);
      expect(object(hero).damage).toBe(Math.max(0, damage - count * 2));
      for (const [i, card] of options.entries())
        expect(object(card).zone).toBe(i < count ? "banishment" : "graveyard");
    });
