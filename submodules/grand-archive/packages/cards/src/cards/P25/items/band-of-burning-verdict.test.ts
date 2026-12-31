import { describe } from "vitest";

import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { bandOfBurningVerdict } from "./band-of-burning-verdict.ts";

/** @covers 7mmve2l328-a1 */
describe("Band of Burning Verdict — entry draw", () => {
  proveOnEnterDraw({
    card: bandOfBurningVerdict,
    abilityId: "7mmve2l328-a1",
    cost: { kind: "memory", amount: 2 },
  });
});

import { expect, it } from "vitest";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blueSlime } from "../../DOA/allies/blue-slime.ts";
import { shimmercloakAssassin } from "../../ALC/allies/shimmercloak-assassin.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import {
  createClassBonusTestChampion,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

/** @covers 7mmve2l328-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const animal of [false, true])
      for (const rested of [false, true])
        for (const expired of [false, true])
          it(`${actor}: class=${bonus}, animal=${animal}, source rested=${rested}, expired=${expired}`, () => {
            const champion = grantTestChampionLevel(
              createClassBonusTestChampion(bandOfBurningVerdict, bonus, "activation-discount"),
              4,
            );
            const setup = entryConditionResponse("band-rest", {
              kind: "rest",
              subject: {
                kind: "each",
                collection: {
                  zones: ["field"],
                  player: "controller",
                  filter: { kind: "type", oneOf: ["ITEM"] },
                },
              },
            });
            const owner = {
              champion,
              zones: {
                field: [bandOfBurningVerdict, giantTortoise, blueSlime, shimmercloakAssassin],
                hand: [setup],
                "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
              },
            };
            const foe = {
              champion,
              zones: {
                field: [giantTortoise, blueSlime, shimmercloakAssassin, shimmercloakAssassin],
                "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
              },
            };
            let game = GrandArchiveTestEngine.startFixture({
              firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
              playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
              playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
            });
            const p = game.player(actor),
              q = game.player(actor === "p1" ? "p2" : "p1"),
              source = p.card(bandOfBurningVerdict);
            const target = p.card(animal ? giantTortoise : blueSlime),
              other = p.card(animal ? blueSlime : giantTortoise),
              hidden = q.cards(shimmercloakAssassin);
            if (rested) {
              p.activate(setup);
              passEffectsStack(game);
            }
            const activate = (ids: (typeof target.objectId)[]) =>
              game
                .player(actor)
                .activateAbility(source, "7mmve2l328-a2", { targets: { "target-1": ids } });
            const before = structuredClone(game.state);
            expect(() => p.declareAttack(target, hidden[0]!)).toThrow();
            expect(game.state).toEqual(before);
            if (!bonus || rested) {
              expect(() => activate([target.objectId])).toThrow();
              expect(game.state).toEqual(before);
              return;
            }
            for (const ids of [
              [],
              [p.card(champion).objectId],
              [source.objectId],
              [p.card(shimmercloakAssassin).objectId],
              [q.card(giantTortoise).objectId],
              [q.card(blueSlime).objectId],
              [target.objectId, other.objectId],
            ]) {
              expect(() => activate(ids)).toThrow();
              expect(game.state).toEqual(before);
            }
            activate([target.objectId]);
            expect(game.state.objects[source.objectId]?.states.has("rested")).toBe(true);
            const paid = structuredClone(game.state);
            expect(() => activate([other.objectId])).toThrow();
            expect(game.state).toEqual(paid);
            game = restoreImbuedEntry(game);
            passEffectsStack(game);
            game = restoreImbuedEntry(game);
            for (const [unit, expected] of [
              [target, 2],
              [other, 1],
            ] as const)
              expect(
                deriveGrandArchiveNumericProperty(game.state.objects[unit.objectId]!, "power", {
                  program: game.program,
                  state: game.state,
                  controllerId: p.id,
                  bindings: {},
                }),
              ).toBe(expected);
            const unmodified = structuredClone(game.state);
            expect(() => game.player(actor).declareAttack(other, hidden[0]!)).toThrow();
            expect(game.state).toEqual(unmodified);
            if (!expired) {
              game.player(actor).declareAttack(target, hidden[0]!);
              game.resolveCombatWithoutRetaliation();
              expect(game.state.objects[hidden[0]!.objectId]?.zone).toBe("graveyard");
            }
            advanceToMain(game, p.id, game.state.turn.number);
            game = restoreImbuedEntry(game);
            const ended = structuredClone(game.state);
            expect(() => game.player(actor).declareAttack(target, hidden[1]!)).toThrow();
            expect(game.state).toEqual(ended);
            game.player(actor).declareAttack(target, q.card(champion));
            game.resolveCombatWithoutRetaliation();
            expect(game.markedDamage(q.card(champion).objectId)).toBe(1);
            expect(game.state.objects[source.objectId]?.zone).toBe("field");
            expect(game.state.stack).toHaveLength(0);
          });
