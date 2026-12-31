import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { noviceHealer } from "./novice-healer.ts";
import { it, expect } from "vitest";

/** @covers b9p4lgdlx7-a1 */
for (const matching of [true, false])
  for (const hits of [1, 2])
    it(`recovers up to 3 on entry, matching=${matching}, starting damage=${3 * hits}`, () => {
      const { game, p, object, pay } = cardScenario(noviceHealer, {
        matching,
        reserve: 10,
        zones: { hand: [noviceHealer, ...copies(hits, nascentBlast)] },
      });
      const hero = p.zone("field")[0]!;
      for (const blast of p.cards(nascentBlast)) {
        p.activate(blast, { reservePayment: pay(3), targets: { "target-1": [hero.objectId] } });
        passEffectsStack(game);
      }
      p.activate(noviceHealer, { reservePayment: pay(3) });
      expect(object(hero).damage).toBe(3 * hits);
      passEffectsStack(game);
      expect(object(p.card(noviceHealer)).zone).toBe("field");
      expect(object(hero).damage).toBe(Math.max(0, 3 * hits - (matching ? 3 : 0)));
    });
