import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { stormSlime } from "../../P24/allies/storm-slime.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { tempestuousSeraphim } from "./tempestuous-seraphim.ts";

/** @covers HYFtrEXYFi-a2 */
describe("Tempestuous Seraphim — Imbue keyword", () => {
  proveImbueKeyword({
    card: tempestuousSeraphim,
    cost: { kind: "reserve", amount: 3 },
    threshold: 2,
    requirement: "advanced",
  });
});

/** @covers HYFtrEXYFi-a3 */
for (const advanced of [1, 2, 3])
  for (const reveal of [false, true])
    it(`activates at fast speed and deals four to an attacking ally only when imbued, reveal=${reveal}, advanced=${advanced}`, () => {
      const { p, q, game, object } = cardScenario(tempestuousSeraphim, {
        zones: {
          field: [giantTortoise, blitzMage],
          hand: [tempestuousSeraphim, ...copies(advanced, stormSlime), ...copies(3 - advanced)],
        },
        opponent: { field: [giantTortoise] },
      });
      const attacker = p.card(giantTortoise),
        defender = q.card(giantTortoise),
        source = p.card(tempestuousSeraphim);
      p.declareAttack(attacker, defender);
      const payment = p.zone("hand").filter((c) => c.objectId !== source.objectId);
      p.activate(source, {
        revealForImbue: reveal,
        reservePayment: payment.map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
      passEffectsStack(game);
      announceTrigger(game, [attacker], [[p.card(blitzMage)], [defender], [p.zone("field")[0]!]]);
      passEffectsStack(game);
      expect(object(source).zone).toBe("field");
      expect(game.markedDamage(attacker.objectId)).toBe(reveal && advanced >= 2 ? 4 : 0);
      expect(game.markedDamage(defender.objectId)).toBe(0);
    });
