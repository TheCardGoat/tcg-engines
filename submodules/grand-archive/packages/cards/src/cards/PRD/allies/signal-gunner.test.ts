import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { oceansBlessing } from "../../FTC/phantasias/oceans-blessing.ts";
import { cooktechApron } from "../items/cooktech-apron.ts";
import { describe, it, expect } from "vitest";
import { signalGunner } from "./signal-gunner.ts";
import { proveRangedAlly } from "../../../testing/ranged-ally.ts";

/** @covers fsudPn5GQH-a1 */
describe("Signal Gunner Ranged", () => {
  proveRangedAlly({ card: signalGunner, power: 1, ranged: 2, classBonus: false });
});

/** @covers fsudPn5GQH-a2 */
for (const matching of [true, false])
  for (const count of [0, 1, 2])
    for (const distant of [true, false])
      it(`stacks Ranged per linked VelTech item only, matching=${matching}, items=${count}, distant=${distant}`, () => {
        const range = entryConditionResponse("make-distant", {
          kind: "set-object-state",
          subject: {
            kind: "each",
            collection: {
              zones: ["field"],
              player: "controller",
              filter: { kind: "type", oneOf: ["ALLY"] },
            },
          },
          state: "distant",
          value: true,
        });
        const { game, p, q, object, pay } = cardScenario(signalGunner, {
          matching,
          reserve: 8,
          zones: {
            field: [signalGunner, giantTortoise],
            hand: [range, oceansBlessing, ...copies(2, cooktechApron)],
          },
        });
        const ally = p.card(signalGunner),
          other = p.card(giantTortoise),
          foe = q.zone("field")[0]!;
        for (const [i, item] of p.cards(cooktechApron).entries()) {
          p.activate(item, {
            targets: { "intrinsic-link-target": [i < count ? ally.objectId : other.objectId] },
            reservePayment: pay(2),
          });
          passEffectsStack(game);
        }
        p.activate(oceansBlessing, {
          targets: { "intrinsic-link-target": [ally.objectId] },
          reservePayment: pay(2),
        });
        passEffectsStack(game);
        if (distant) {
          p.activate(range);
          passEffectsStack(game);
        }
        p.declareAttack(ally, foe);
        game.resolveCombatWithoutRetaliation();
        expect(object(foe).damage).toBe(1 + (distant ? 2 + (matching ? 2 * count : 0) : 0));
      });
