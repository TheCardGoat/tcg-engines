import { solomonMasterOfElements } from "../../RDO/allies/solomon-master-of-elements.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { fractalOfSparks } from "../../SP4/phantasias/fractal-of-sparks.ts";
import { aeneanCryosalvo } from "./aenean-cryosalvo.ts";
import { it, expect } from "vitest";

/** @covers NHTouMzz3o-a1 */
/** @covers NHTouMzz3o-a2 */
for (const level of [4, 5])
  for (const matching of [true, false])
    for (const count of [0, 1, 3])
      it(`each controlled Fractal is a separate source, including later effects this turn, level=${level}, matching=${matching}, count=${count}`, () => {
        const { game, p, q, object, activateFor, pay } = cardScenario(
          matching ? solomonMasterOfElements : fractalOfSparks,
          {
            level,
            reserve: 4,
            zones: {
              field: [...copies(count, fractalOfSparks), trainingSword],
              hand: [aeneanCryosalvo],
              "main-deck": copies(6),
            },
            opponent: { field: [fractalOfSparks], "main-deck": copies(5) },
          },
        );
        const foe = q.zone("field")[0]!,
          sources = p.cards(fractalOfSparks),
          targets = { "target-1": [foe.objectId] },
          amount = matching && level >= 5 ? 2 : 1;
        expect(() =>
          p.activate(aeneanCryosalvo, {
            reservePayment: pay(3),
            targets: { "target-1": [p.card(trainingSword).objectId] },
          }),
        ).toThrow();
        activateFor(aeneanCryosalvo, 3, { targets });
        passEffectsStack(game);
        expect(object(foe).damage).toBe(amount * count);
        const hits = game.state.eventHistory.filter((e) => e.type === "damage-marked");
        expect(hits.map((e) => e.sourceId).sort()).toEqual(sources.map((c) => c.objectId).sort());
        expect(hits.map((e) => e.amount)).toEqual(Array(count).fill(amount));
        const source = sources[0];
        if (!source) return;
        const spark = () => {
          p.activateAbility(source, "5pw07bh5wf-a2", { targets });
          passEffectsStack(game);
        };
        spark();
        expect(object(foe).damage).toBe(amount * (count + 1));
        advanceToMain(game, p.id, game.state.turn.number);
        spark();
        expect(object(foe).damage).toBe(amount * (count + 1) + 1);
      });
