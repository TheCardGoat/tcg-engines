import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { productionCrawldroid } from "../allies/production-crawldroid.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { scarsOfOld } from "./scars-of-old.ts";
import { proveDrawThenDiscard } from "../../../testing/draw-then-discard.ts";

/** @covers lD0sK81PZT-a1 */
describe("scars-of-old — draw then discard", () => {
  proveDrawThenDiscard(scarsOfOld, 1, 1);
});

/** @covers lD0sK81PZT-a2 */
for (const matching of [true, false])
  for (const count of [0, 1, 2])
    it(`buffs only damaged friendly allies after draw and discard, class=${matching}, count=${count}`, () => {
      const fixture = cardScenario(scarsOfOld, {
        matching,
        reserve: 11,
        zones: {
          field: [giantTortoise, productionCrawldroid, grayWolf],
          hand: [scarsOfOld, ...damageSpells(2, 2, 2, 2)],
          "main-deck": copies(5),
        },
        opponent: { field: [giantTortoise] },
      });
      const { game, p, q, pay, object } = fixture;
      const hero = p.zone("field")[0]!,
        foe = q.card(giantTortoise),
        top = p.zone("main-deck")[0]!,
        allies = [p.card(giantTortoise), p.card(productionCrawldroid), p.card(grayWolf)];
      for (const unit of [hero, foe, ...allies.slice(0, count)]) dealSpellDamage(fixture, unit, 2);
      p.activate(scarsOfOld, { reservePayment: pay(2) });
      passEffectsStack(game);
      expect(object(top).zone).toBe("hand");
      answerDecision(game, "resolve-effect-choice", [top.objectId]);
      passEffectsStack(game);
      expect(object(top).zone).toBe("graveyard");
      for (const [index, unit] of allies.entries())
        expect(object(unit).counters.buff ?? 0).toBe(matching && index < count ? 1 : 0);
      for (const unit of [hero, foe]) expect(object(unit).counters.buff ?? 0).toBe(0);
    });
