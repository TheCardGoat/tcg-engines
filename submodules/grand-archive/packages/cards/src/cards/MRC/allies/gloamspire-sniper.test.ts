import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack, advanceCombatToTrigger } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { creepingTorment } from "../../ALC/phantasias/creeping-torment.ts";
import { describe, it, expect } from "vitest";
import { proveKeywordGroup } from "../../../testing/keyword-group.ts";
import { gloamspireSniper } from "./gloamspire-sniper.ts";

/** @covers 6hjlgx72rf-a1 */
describe("Gloamspire Sniper — printed keywords", () => {
  proveKeywordGroup({
    card: gloamspireSniper,
    keywords: [
      {
        name: "ranged",
        value: 4,
      },
      {
        name: "true-sight",
      },
    ],
  });
});

/** @covers 6hjlgx72rf-a2 */
for (const matching of [true, false])
  for (const kill of [true, false])
    for (const own of [true, false])
      it(`generates a new Curse for a chosen champion only on a class kill, class=${matching}, kill=${kill}, own=${own}`, () => {
        const { game, p, q, object } = cardScenario(gloamspireSniper, {
          matching,
          zones: { field: [gloamspireSniper], hand: [creepingTorment] },
          opponent: { field: [woodlandSquirrels, giantTortoise] },
        });
        const hero = p.zone("field")[0]!,
          foe = q.zone("field")[0]!,
          sniper = p.card(gloamspireSniper),
          victim = q.card(kill ? woodlandSquirrels : giantTortoise);
        const existing = p.card(creepingTorment),
          before = new Set(Object.keys(game.state.objects));
        p.declareAttack(sniper, victim);
        advanceCombatToTrigger(game);
        if (matching && kill) {
          const target = own ? hero : foe;
          announceTrigger(game, [target], [[sniper], [], [hero, foe]], "target-champion");
          passEffectsStack(game);
          const generated = p.card(creepingTorment, { zone: "inner-lineage" });
          expect(before.has(generated.objectId)).toBe(false);
          expect(object(generated)).toMatchObject({
            hostId: target.objectId,
            ownerId: p.id,
            isToken: false,
          });
        }
        game.resolveCombatWithoutRetaliation();
        expect(object(existing).zone).toBe("hand");
        expect(p.cards(creepingTorment, { zone: "inner-lineage" })).toHaveLength(
          Number(matching && kill),
        );
        expect(object(victim).zone).toBe(kill ? "graveyard" : "field");
      });
