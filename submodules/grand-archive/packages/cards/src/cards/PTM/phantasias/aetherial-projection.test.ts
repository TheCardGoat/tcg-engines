import { resonantAether } from "../../DTR/actions/resonant-aether.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { imperialRifleman } from "../../P24/allies/imperial-rifleman.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { reorderGlimpse } from "../../../testing/glimpse-play.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { strategicPlanning } from "../../DOA/actions/strategic-planning.ts";
import { trivariateDream } from "../../DTR/weapons/trivariate-dream.ts";
import { aetherialProjection } from "./aetherial-projection.ts";
import { it, expect } from "vitest";

/** @covers ud8s2Kjuyr-a1 */
for (const diana of [true, false])
  for (const astra of [true, false])
    it(`requires Diana and a matching element to load from a glimpse, Diana=${diana}, Astra=${astra}`, () => {
      const { game, p, object, pay } = cardScenario(
        astra ? aetherialProjection : strategicPlanning,
        {
          reserve: 2,
          name: diana ? "Diana" : "Other",
          zones: {
            field: [trivariateDream],
            hand: [strategicPlanning],
            "main-deck": [aetherialProjection, ...copies(3)],
          },
        },
      );
      const [source, next] = p.zone("main-deck"),
        weapon = p.card(trivariateDream);
      p.activate(strategicPlanning, { reservePayment: pay(2) });
      passEffectsStack(game);
      const load = () =>
        answerDecision(game, "resolve-glimpse", {
          kind: "reorder",
          loads: [{ cardId: source!.objectId, weaponId: weapon.objectId }],
          top: [next!.objectId],
          bottom: [],
        });
      if (astra && diana) {
        load();
        expect(object(source!)).toMatchObject({ zone: "loaded", hostId: weapon.objectId });
      } else {
        expect(load).toThrow();
        reorderGlimpse(game, p.id, 2);
        expect(object(source!).zone).toBe("main-deck");
      }
    });

/** @covers ud8s2Kjuyr-a2 */
for (const diana of [true, false])
  for (const astra of [true, false])
    for (const accept of [true, false])
      it(`may enter as a friendly Aetherwing with a Ranger-specific wield permission, Diana=${diana}, Astra=${astra}, copy=${accept}`, () => {
        const { game, p, q, object, stat, pay } = cardScenario(
          astra ? aetherialProjection : strategicPlanning,
          {
            reserve: 3,
            name: diana ? "Diana" : "Other",
            zones: {
              field: [trivariateDream, trainingSword, imperialRifleman, giantTortoise],
              hand: [aetherialProjection, resonantAether],
            },
            opponent: { field: [trivariateDream] },
          },
        );
        const source = p.card(aetherialProjection),
          weapon = p.card(trivariateDream),
          foe = q.zone("field")[0]!,
          ranger = p.card(imperialRifleman),
          other = p.card(giantTortoise);
        p.activate(source, { reservePayment: pay(2) });
        passEffectsStack(game);
        if (diana && astra) {
          answerDecision(game, "choose-replacement", accept);
          passEffectsStack(game);
          if (accept) {
            for (const invalid of [p.card(trainingSword), q.card(trivariateDream)])
              expect(() =>
                answerDecision(game, "resolve-effect-choice", [invalid.objectId]),
              ).toThrow();
            answerDecision(game, "resolve-effect-choice", [weapon.objectId]);
            passEffectsStack(game);
          }
        }
        const copied = diana && astra && accept;
        expect(game.state.decision).toBeNull();
        expect(object(source).zone).toBe("field");
        expect(object(source).activeDefinitionId ?? object(source).definitionId).toBe(
          copied ? trivariateDream.canonicalId : aetherialProjection.canonicalId,
        );
        if (!copied) return;
        expect(object(source).counters.durability).toBe(3);
        expect(() => p.declareAttack(ranger, foe, { weaponIds: [source.objectId] })).toThrow();
        p.activate(resonantAether, { reservePayment: pay(1) });
        passEffectsStack(game);
        answerDecision(game, "resolve-effect-choice", [source.objectId]);
        passEffectsStack(game);
        expect(() => p.declareAttack(other, foe, { weaponIds: [source.objectId] })).toThrow();
        expect(() => p.declareAttack(ranger, foe, { weaponIds: [weapon.objectId] })).toThrow();
        p.declareAttack(ranger, foe, { weaponIds: [source.objectId] });
        game.resolveCombatWithoutRetaliation();
        expect(stat(ranger, "power")).toBe(1);
        expect(object(foe).damage).toBe(3);
        expect(object(source).counters.durability).toBe(2);
        expect(object(weapon).counters.durability).toBe(3);
      });
