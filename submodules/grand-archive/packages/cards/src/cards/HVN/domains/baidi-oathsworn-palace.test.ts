import { passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { tacticalRetreat } from "../../PRD/actions/tactical-retreat.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { imperialRifleman } from "../../P24/allies/imperial-rifleman.ts";
import { baidiOathswornPalace } from "./baidi-oathsworn-palace.ts";
import { it, expect } from "vitest";

/** @covers 43rtqovkti-a2 */
for (const matching of [true, false])
  it(`gives Ranged 1 to friendly Ranger units and stacks it with Ranged 2, Ranger champion=${matching}`, () => {
    const { game, p, q, object, pay } = cardScenario(baidiOathswornPalace, {
      matching,
      reserve: 3,
      zones: {
        field: [baidiOathswornPalace, imperialRifleman, giantTortoise],
        hand: [tacticalRetreat],
      },
      opponent: { field: [imperialRifleman] },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      rifle = p.card(imperialRifleman);
    const ranged = (ref: typeof hero) =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(ref))
        .flatMap((k) => (k.name === "ranged" ? [k.value] : []))
        .sort();
    expect([hero, rifle, p.card(giantTortoise), q.card(imperialRifleman)].map(ranged)).toEqual([
      matching ? [1] : [],
      [1, 2],
      [],
      [2],
    ]);
    p.activate(tacticalRetreat, {
      reservePayment: pay(3),
      targets: { "target-1": [rifle.objectId] },
    });
    passEffectsStack(game);
    p.declareAttack(rifle, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(4);
  });
