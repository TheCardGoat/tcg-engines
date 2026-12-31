import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { wornGearblade } from "./worn-gearblade.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

/** @covers r1o0qtb31x-a1 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const durability of [1, 3])
      for (const own of [false, true])
        for (const ally of [false, true])
          for (const expired of [false, true])
            it(`${actor}: class=${bonus}, durability=${durability}, own=${own}, ally=${ally}, expired=${expired}`, () => {
              const champion = enableAllTestElements(
                grantTestChampionLevel(
                  createClassBonusTestChampion(wornGearblade, bonus, "activation-discount"),
                  1,
                ),
              );
              const setup = entryConditionResponse("gearblade-durability", {
                kind: "remove-counter",
                subject: {
                  kind: "each",
                  collection: {
                    zones: ["field"],
                    player: "controller",
                    filter: { kind: "type", oneOf: ["WEAPON"] },
                  },
                },
                counter: "durability",
                amount: 2,
              });
              const owner = {
                champion,
                zones: {
                  field: [wornGearblade, giantTortoise],
                  hand: [
                    setup,
                    fireball,
                    fireball,
                    fireball,
                    ...Array.from({ length: 12 }, () => woodlandSquirrels),
                  ],
                  "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
                },
              };
              const foe = {
                champion,
                zones: {
                  field: [giantTortoise],
                  "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
                },
              };
              let game = GrandArchiveTestEngine.startFixture({
                firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
                playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
                playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
              });
              const p = game.player(actor),
                q = game.player(actor === "p1" ? "p2" : "p1");
              const source = p.card(wornGearblade);
              const target = (own ? p : q).card(ally ? giantTortoise : champion).objectId;
              if (durability === 1) {
                p.activate(setup);
                passEffectsStack(game);
              }
              expect(game.state.objects[source.objectId]?.counters.durability).toBe(durability);
              const activate = (ids: (typeof target)[]) =>
                game
                  .player(actor)
                  .activateAbility(source, "r1o0qtb31x-a1", { targets: { "target-1": ids } });
              const before = structuredClone(game.state);
              if (!bonus) {
                expect(() => activate([target])).toThrow();
                expect(game.state).toEqual(before);
                return;
              }
              for (const ids of [[], [source.objectId], [target, target]]) {
                expect(() => activate(ids)).toThrow();
                expect(game.state).toEqual(before);
              }
              activate([target]);
              expect(game.state.objects[source.objectId]?.zone).toBe(
                durability === 1 ? "banishment" : "field",
              );
              if (durability > 1) {
                expect(game.state.objects[source.objectId]?.counters.durability).toBe(2);
                expect(game.state.objects[source.objectId]?.states.has("rested")).toBe(true);
              }
              const paid = structuredClone(game.state);
              expect(() => activate([target])).toThrow();
              expect(game.state).toEqual(paid);
              game = restoreImbuedEntry(game);
              passEffectsStack(game);
              if (expired) advanceToMain(game, p.id, game.state.turn.number);
              game = restoreImbuedEntry(game);
              const unrelated = (own && !ally ? q : p).card(champion).objectId;
              const hit = (id: typeof target) => {
                const player = game.player(actor);
                player.activate(player.cards(fireball, { zone: "hand" })[0]!, {
                  reservePayment: player
                    .cards(woodlandSquirrels, { zone: "hand" })
                    .slice(0, 4)
                    .map((c) => ({ kind: "card", cardId: c.objectId })),
                  targets: { "target-1": [id] },
                });
                passEffectsStack(game);
              };
              hit(unrelated);
              expect(game.markedDamage(unrelated)).toBe(2);
              hit(target);
              expect(game.markedDamage(target)).toBe(expired ? 2 : 1);
              game = restoreImbuedEntry(game);
              hit(target);
              expect(game.markedDamage(target)).toBe(expired ? 4 : 3);
              expect(game.state.stack).toHaveLength(0);
            });

import { cellwardenDroid } from "../../PRD/allies/cellwarden-droid.ts";
import { umbilicalRitual } from "../../PRD/actions/umbilical-ritual.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
/** @covers r1o0qtb31x-a2 */
for (const actor of ["p1", "p2"])
  for (const opposing of [false, true])
    for (const automaton of [false, true])
      for (const present of [false, true])
        for (const mode of ["damage", "sacrifice", "bounce", "banish"] as const)
          it(`${actor}: death opposing=${opposing}, automaton=${automaton}, source present=${present}, mode=${mode}`, () => {
            const champion = enableAllTestElements(
              grantTestChampionLevel(
                createClassBonusTestChampion(wornGearblade, false, "activation-discount"),
                5,
              ),
            );
            const victimCard = automaton ? cellwardenDroid : giantTortoise;
            const banish = entryConditionResponse("gearblade-banish", {
              kind: "banish-object",
              subject: {
                kind: "each",
                collection: {
                  zones: ["field"],
                  player: "controller",
                  filter: { kind: "type", oneOf: ["ALLY"] },
                },
              },
            });
            const hand = [
              fireball,
              fireball,
              umbilicalRitual,
              umbilicalRitual,
              reclaim,
              banish,
              ...Array.from({ length: 10 }, () => woodlandSquirrels),
            ];
            const zones = {
              field: [victimCard, victimCard],
              hand,
              "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
            };
            const owner = {
              champion,
              zones: {
                ...zones,
                field: [...zones.field, ...(present ? [wornGearblade] : [])],
                banishment: present ? [] : [wornGearblade],
              },
            };
            const foe = { champion, zones: { ...zones, field: [...zones.field, wornGearblade] } };
            const casterId = opposing ? (actor === "p1" ? "p2" : "p1") : actor;
            let game = GrandArchiveTestEngine.startFixture({
              firstPlayer: casterId === "p1" ? "playerOne" : "playerTwo",
              playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
              playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
            });
            const p = game.player(actor),
              q = game.player(actor === "p1" ? "p2" : "p1"),
              caster = game.player(casterId);
            const source = p.card(wornGearblade),
              control = q.card(wornGearblade);
            const initial = game.state.objects[source.objectId]?.counters.durability ?? 0;
            const victims = caster.cards(victimCard, { zone: "field" });
            for (
              let index = 0;
              index < (mode === "damage" || mode === "sacrifice" ? 2 : 1);
              index++
            ) {
              const current = game.player(casterId),
                victim = victims[index]!;
              const pay = (n: number) =>
                current
                  .cards(woodlandSquirrels, { zone: "hand" })
                  .slice(0, n)
                  .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
              if (mode === "damage")
                current.activate(current.cards(fireball, { zone: "hand" })[0]!, {
                  reservePayment: pay(4),
                  targets: { "target-1": [victim.objectId] },
                });
              else if (mode === "sacrifice")
                current.activate(current.cards(umbilicalRitual, { zone: "hand" })[0]!, {
                  costSelections: [[victim.objectId]],
                });
              else if (mode === "bounce")
                current.activate(reclaim, {
                  reservePayment: pay(2),
                  targets: { "target-1": [victim.objectId] },
                });
              else current.activate(banish);
              expect(game.state.objects[source.objectId]?.counters.durability ?? 0).toBe(
                initial + (present && !opposing && automaton ? index : 0),
              );
              game = restoreImbuedEntry(game);
              passEffectsStack(game);
              const increase =
                automaton && (mode === "damage" || mode === "sacrifice") ? index + 1 : 0;
              expect(game.state.objects[source.objectId]?.counters.durability ?? 0).toBe(
                initial + (present && !opposing ? increase : 0),
              );
              expect(game.state.objects[control.objectId]?.counters.durability).toBe(
                3 + (opposing ? increase : 0),
              );
              expect(game.state.objects[victim.objectId]?.zone).toBe(
                mode === "bounce" ? "hand" : mode === "banish" ? "banishment" : "graveyard",
              );
              game = restoreImbuedEntry(game);
            }
            expect(game.state.stack).toHaveLength(0);
          });
