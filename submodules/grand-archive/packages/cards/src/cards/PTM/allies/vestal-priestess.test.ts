import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { vestalPriestess } from "./vestal-priestess.ts";
import { it, expect } from "vitest";

/** @covers 12XYNDPi49-a3 */
for (const matching of [true, false])
  for (const hits of [1, 2])
    it(`recovers up to 4 on entry, matching=${matching}, starting damage=${3 * hits}`, () => {
      const { game, p, object, pay } = cardScenario(vestalPriestess, {
        matching,
        reserve: 10,
        zones: { hand: [vestalPriestess, ...copies(hits, nascentBlast)] },
      });
      const hero = p.zone("field")[0]!;
      for (const blast of p.cards(nascentBlast)) {
        p.activate(blast, { reservePayment: pay(3), targets: { "target-1": [hero.objectId] } });
        passEffectsStack(game);
      }
      p.activate(vestalPriestess, { reservePayment: pay(3) });
      expect(object(hero).damage).toBe(3 * hits);
      passEffectsStack(game);
      expect(object(p.card(vestalPriestess)).zone).toBe("field");
      expect(object(hero).damage).toBe(Math.max(0, 3 * hits - 4));
    });
