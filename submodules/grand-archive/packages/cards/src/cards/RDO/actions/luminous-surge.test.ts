import {
  createClassBonusTestChampion,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { damageScenario } from "../../../testing/damage-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { luminousSurge } from "./luminous-surge.ts";
import { it, expect } from "vitest";

/** @covers KOqdA7G6by-a1 */
for (const kind of ["champion", "ally"])
  it(`recovers three on resolution and grants only the selected unit's next attack +3, ${kind}`, () => {
    const { p, q, game, object, pay } = damageScenario(luminousSurge, 5, {
      reserve: 2,
      zones: { field: [trainingSword, giantTortoise], hand: [luminousSurge] },
    });
    const ally = p.card(giantTortoise),
      hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      weapon = p.card(trainingSword);
    const cast = (ref: typeof ally) =>
      p.activate(luminousSurge, {
        reservePayment: pay(2),
        targets: { "target-1": [ref.objectId] },
      });
    expect(() => cast(weapon)).toThrow();
    cast(kind === "champion" ? hero : ally);
    passEffectsStack(game);
    expect(object(hero).damage).toBe(2);
    p.declareAttack(hero, foe, { weaponIds: [weapon.objectId] });
    expect(game.state.stack).toHaveLength(0);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(kind === "champion" ? 4 : 1);
    p.declareAttack(ally, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(5);
  });

/** @covers KOqdA7G6by-a2 */
for (const matching of [true, false])
  for (const element of [true, false])
    it(`adds one for each reveal from memory with both bonuses, class=${matching}, element=${element}`, () => {
      const base = createClassBonusTestChampion(luminousSurge, matching, "activation-discount");
      const champion = element
        ? base
        : {
            ...base,
            layout: {
              kind: "single-faced" as const,
              face: { ...requireSingleFace(base), elements: ["NORM"] as const },
            },
          };
      const reveal = entryConditionResponse("reveal", {
        kind: "reveal",
        player: "controller",
        selection: {
          id: "memory",
          kind: "choice",
          declared: "resolution",
          chooser: "controller",
          count: { kind: "all" },
          candidates: {
            kind: "card",
            zones: ["memory"],
            relationship: "zone-of",
            player: "controller",
          },
        },
      });
      const { game, p, q, object } = cardScenario(luminousSurge, {
        champion,
        zones: {
          hand: copies(2, reveal),
          memory: [luminousSurge],
          field: [giantTortoise, trainingSword],
        },
        opponent: { memory: [luminousSurge] },
      });
      const ally = p.card(giantTortoise),
        foe = q.zone("field")[0]!;
      for (const action of p.cards(reveal)) {
        p.activate(action);
        passEffectsStack(game);
        if (matching && element) {
          announceTrigger(game, [ally], [[p.card(trainingSword)]]);
          passEffectsStack(game);
        }
        expect(object(p.card(luminousSurge)).zone).toBe("memory");
      }
      p.declareAttack(ally, foe);
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(matching && element ? 3 : 1);
    });
