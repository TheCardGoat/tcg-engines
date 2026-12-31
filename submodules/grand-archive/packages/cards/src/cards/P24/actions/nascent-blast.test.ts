import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { heightenSpellcraft } from "./heighten-spellcraft.ts";
import { nascentBlast } from "./nascent-blast.ts";
import { it, expect } from "vitest";

/** @covers vajycopxgf-a1 */
for (const empowered of [false, true])
  for (const champion of [true, false])
    it(`hits a unit for three and returns to memory only if empowered, champion=${champion}, empowered=${empowered}`, () => {
      const { p, q, game, pay, object } = cardScenario(nascentBlast, {
        reserve: 4,
        zones: { hand: [nascentBlast, heightenSpellcraft] },
        opponent: { field: [giantTortoise, trainingSword] },
      });
      if (empowered) {
        p.activate(heightenSpellcraft, { reservePayment: pay(1) });
        passEffectsStack(game);
      }
      const source = p.card(nascentBlast),
        target = champion ? q.zone("field")[0]! : q.card(giantTortoise);
      const use = (ref: typeof source) =>
        p.activate(source, { targets: { "target-1": [ref.objectId] }, reservePayment: pay(3) });
      expect(() => use(q.card(trainingSword))).toThrow();
      use(target);
      expect(game.markedDamage(target.objectId)).toBe(0);
      passEffectsStack(game);
      expect(game.markedDamage(target.objectId)).toBe(3);
      expect(object(source).zone).toBe(empowered ? "memory" : "graveyard");
    });
