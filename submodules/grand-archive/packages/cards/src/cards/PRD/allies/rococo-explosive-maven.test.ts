import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { rococoExplosiveMaven } from "./rococo-explosive-maven.ts";
import { it, expect } from "vitest";

/** @covers m6h38lrj52-a1 */
for (const influence of [1, 4, 5])
  for (const own of [true, false])
    it(`checks the controller's influence on resolution, influence=${influence}, own champion=${own}`, () => {
      const { game, p, q, object, pay } = cardScenario(rococoExplosiveMaven, {
        reserve: 1,
        zones: { hand: [rococoExplosiveMaven], memory: copies(influence - 1) },
        opponent: { field: [giantTortoise], hand: copies(7) },
      });
      const hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!;
      p.activate(rococoExplosiveMaven, { reservePayment: pay(1) });
      passEffectsStack(game);
      announceTrigger(
        game,
        [own ? hero : foe],
        [[p.card(rococoExplosiveMaven)], [q.card(giantTortoise)], [hero, foe], []],
      );
      passEffectsStack(game);
      expect(object(hero).damage).toBe(own && influence <= 4 ? 2 : 0);
      expect(object(foe).damage).toBe(!own && influence <= 4 ? 2 : 0);
    });
