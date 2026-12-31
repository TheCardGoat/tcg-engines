import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { aeneanSwellingTides } from "../actions/aenean-swelling-tides.ts";
import { foundPower } from "../../RDO/actions/found-power.ts";
import { describe, it, expect } from "vitest";
import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { aeneanFluxGenerator } from "./aenean-flux-generator.ts";

/** @covers oCqKBEPemA-a1 */
describe("Aenean Flux Generator — entry draw", () => {
  proveOnEnterDraw({
    card: aeneanFluxGenerator,
    abilityId: "oCqKBEPemA-a1",
    cost: { kind: "reserve", amount: 3 },
    destination: "memory",
  });
});

/** @covers oCqKBEPemA-a2 */
for (const matching of [true, false])
  for (const empowered of [true, false])
    for (const aenean of [true, false])
      for (const accept of [true, false]) {
        if (!accept && !(aenean && matching && empowered)) continue;
        it(`rests only for a matching empowered Aenean Spell and then targets a champion, class=${matching}, empowered=${empowered}, Aenean=${aenean}, rest=${accept}`, () => {
          const action = aenean ? aeneanSwellingTides : nascentBlast;
          const { game, p, q, object, pay } = cardScenario(aeneanFluxGenerator, {
            matching,
            reserve: 5,
            zones: { field: [aeneanFluxGenerator, giantTortoise], hand: [foundPower, action] },
          });
          const generator = p.card(aeneanFluxGenerator),
            foe = q.zone("field")[0]!,
            hero = p.zone("field")[0]!;
          if (empowered) {
            p.activate(foundPower, { reservePayment: pay(1) });
            passEffectsStack(game);
          }
          p.activate(action, {
            reservePayment: pay(aenean ? 2 : 3),
            ...(!aenean ? { targets: { "target-1": [hero.objectId] } } : {}),
          });
          passEffectsStack(game);
          const offered = matching && aenean && empowered;
          if (offered) {
            answerDecision(game, "resolve-optional-effect", accept);
            if (accept) {
              expect(object(generator).states.has("rested")).toBe(true);
              announceTrigger(game, [foe], [[p.card(giantTortoise)], [generator]]);
              expect(object(foe).damage).toBe(0);
            }
            passEffectsStack(game);
          }
          expect(game.state.decision).toBeNull();
          expect(object(generator).states.has("rested")).toBe(offered && accept);
          expect(object(foe).damage).toBe(offered && accept ? 2 : 0);
        });
      }
