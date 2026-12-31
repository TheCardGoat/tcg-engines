import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { aeneanSwellingTides } from "../../PRD/actions/aenean-swelling-tides.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { describe, it, expect } from "vitest";
import { lightveilAgent } from "./lightveil-agent.ts";
import { proveClassBonusStealth } from "../../../testing/class-bonus-stealth.ts";

/** @covers jcaLgesx0e-a1 */
describe("lightveilAgent — Class Bonus Stealth", () => {
  proveClassBonusStealth(lightveilAgent);
});

/** @covers jcaLgesx0e-a2 */
for (const own of [false, true])
  for (const damaged of [false, true])
    it(`responds to its controller recovering even at full life, own=${own}, damaged=${damaged}`, () => {
      const { game, p, q, object } = cardScenario(lightveilAgent, {
        firstPlayer: own ? "playerOne" : "playerTwo",
        zones: { field: [lightveilAgent], hand: [nascentBlast, aeneanSwellingTides, ...copies(5)] },
        opponent: { hand: [nascentBlast, aeneanSwellingTides, ...copies(5)] },
      });
      const actor = own ? p : q,
        source = p.card(lightveilAgent),
        hero = actor.zone("field")[0]!;
      const pay = (n: number) =>
        actor
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      if (damaged) {
        actor.activate(nascentBlast, {
          targets: { "target-1": [hero.objectId] },
          reservePayment: pay(3),
        });
        passEffectsStack(game);
        expect(object(hero).damage).toBe(3);
      }
      actor.activate(aeneanSwellingTides, { reservePayment: pay(2) });
      expect(object(source).counters.buff ?? 0).toBe(0);
      passEffectsStack(game);
      expect(object(hero).damage).toBe(0);
      expect(object(source).counters.buff ?? 0).toBe(own ? 1 : 0);
    });
