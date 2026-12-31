import { cardScenario } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { evasiveManeuvers } from "../../P24/actions/evasive-maneuvers.ts";
import { damageScenario } from "../../../testing/damage-scenario.ts";
import { passEffectsStack, answerDecision } from "../../../testing/decisions.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { annihilation } from "./annihilation.ts";
import { it, expect } from "vitest";

/** @covers pvzvqx16w4-a1 */
for (const damage of [34, 35, 36])
  it(`checks the current damage before accepting a fast response, damage=${damage}`, () => {
    const { game, p, pay, activateFor, object } = damageScenario(annihilation, damage, {
      matching: false,
      reserve: 8,
      zones: { hand: [annihilation, giantTortoise] },
    });
    const card = p.card(annihilation);
    p.activate(giantTortoise, { reservePayment: pay(4) });
    const before = game.state;
    if (damage < 35) {
      expect(() => p.activate(card, { reservePayment: pay(3) })).toThrow(/speed|slow|timing/i);
      expect(game.state).toEqual(before);
      passEffectsStack(game);
    }
    activateFor(card, 3);
    expect(game.state.stack).toHaveLength(damage >= 35 ? 2 : 1);
    passEffectsStack(game);
    expect(object(card).zone).toBe("graveyard");
  });

/** @covers pvzvqx16w4-a2 */
for (const matching of [true, false])
  for (const amount of [0, 2, 3, 4, 7])
    for (const prevent of [true, false])
      it(`uses actual damage to select both players' objects at resolution, class=${matching}, chosen=${amount}, prevention=${prevent}`, () => {
        const { game, p, q, object, pay } = cardScenario(annihilation, {
          matching,
          reserve: 4,
          zones: {
            hand: [annihilation, evasiveManeuvers],
            field: [blitzMage, grayWolf, woodlandSquirrels, trainingSword],
          },
          opponent: { field: [blitzMage, giantTortoise, woodlandSquirrels] },
        });
        const hero = p.zone("field")[0]!,
          foe = q.zone("field")[0]!;
        if (prevent) {
          p.activate(evasiveManeuvers, {
            reservePayment: pay(1),
            targets: { "target-1": [hero.objectId] },
          });
          passEffectsStack(game);
        }
        p.activate(annihilation, { reservePayment: pay(3) });
        passEffectsStack(game);
        expect(object(hero).damage).toBe(0);
        if (matching) {
          for (const wrong of [-1, 8])
            expect(() => answerDecision(game, "resolve-effect-choice", wrong)).toThrow();
          answerDecision(game, "resolve-effect-choice", amount);
          passEffectsStack(game);
        }
        const hit = matching ? Math.max(0, amount - (prevent ? 2 : 0)) : 0;
        expect(object(hero).damage).toBe(hit);
        expect(object(foe).damage).toBe(0);
        const zone = (cost: number) => (matching && cost === hit ? "graveyard" : "field");
        for (const actor of [p, q]) {
          expect(object(actor.card(blitzMage)).zone).toBe(zone(3));
          expect(actor.cards(woodlandSquirrels, { zone: "field" })).toHaveLength(
            zone(0) === "field" ? 1 : 0,
          );
        }
        expect(object(p.card(grayWolf)).zone).toBe(zone(2));
        expect(object(q.card(giantTortoise)).zone).toBe(zone(4));
        expect(object(p.card(trainingSword)).zone).toBe("field");
      });
