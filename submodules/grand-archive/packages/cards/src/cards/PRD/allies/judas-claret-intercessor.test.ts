import { describe } from "vitest";
import { judasClaretIntercessor } from "./judas-claret-intercessor.ts";
import { proveAllySacrificeCounter } from "../../../testing/ally-sacrifice-counter.ts";
/** @covers AbjQkcN57S-a1 */
describe("Judas — ally sacrifice", () =>
  proveAllySacrificeCounter(judasClaretIntercessor, "AbjQkcN57S-a1", "buff"));

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";

/** @covers AbjQkcN57S-a3 */
for (const actor of ["p1", "p2"])
  for (const championClass of ["MAGE", "WARRIOR", "SPIRIT"] as const)
    for (const expired of [false, true])
      for (const uses of [1, 2])
        it(`${actor}: class=${championClass}, expired=${expired}, uses=${uses}`, () => {
          const base = createClassBonusTestChampion(
            judasClaretIntercessor,
            true,
            "activation-discount",
          );
          const face = requireSingleFace(base);
          const champion = enableAllTestElements({
            ...base,
            layout: {
              kind: "single-faced",
              face: {
                ...face,
                typeLine: { ...face.typeLine, classes: [championClass], subtypes: [championClass] },
              },
            },
          });
          const owner = {
            champion,
            zones: {
              field: [judasClaretIntercessor, woodlandSquirrels, woodlandSquirrels, trainingSword],
              hand: [fireball, fireball, ...Array.from({ length: 16 }, () => woodlandSquirrels)],
              "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
            },
          };
          const foe = {
            champion,
            zones: {
              field: [woodlandSquirrels],
              "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
            },
          };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const source = p.card(judasClaretIntercessor),
            sacrifices = p.cards(woodlandSquirrels, { zone: "field" });
          const pay = (n: number) =>
            game
              .player(actor)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, n)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          const activate = (ids: (typeof source.objectId)[], n = 2) =>
            game.player(actor).activateAbility(source, "AbjQkcN57S-a3", {
              reservePayment: pay(n),
              costSelections: [ids],
            });
          const before = structuredClone(game.state);
          if (championClass === "SPIRIT") {
            expect(() => activate([sacrifices[0]!.objectId])).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          for (const ids of [
            [],
            [source.objectId],
            [p.card(trainingSword).objectId],
            [q.card(woodlandSquirrels).objectId],
            sacrifices.map((c) => c.objectId),
            [sacrifices[0]!.objectId, sacrifices[0]!.objectId],
          ]) {
            expect(() => activate(ids)).toThrow();
            expect(game.state).toEqual(before);
          }
          for (const n of [0, 1, 3]) {
            expect(() => activate([sacrifices[0]!.objectId], n)).toThrow();
            expect(game.state).toEqual(before);
          }
          for (let i = 0; i < uses; i++) {
            const top = game.player(actor).zone("main-deck")[0]!.objectId;
            const memory = game.state.zones[p.id].memory.length;
            const hand = game.state.zones[p.id].hand.length;
            activate([sacrifices[i]!.objectId]);
            expect(game.state.objects[sacrifices[i]!.objectId]?.zone).toBe("graveyard");
            expect(game.state.objects[top]?.zone).toBe("main-deck");
            expect(game.state.zones[p.id].memory).toHaveLength(memory + 2);
            game = restoreImbuedEntry(game);
            passEffectsStack(game);
            expect(game.state.objects[top]?.zone).toBe("memory");
            expect(game.state.zones[p.id].memory).toHaveLength(memory + 3);
            expect(game.state.zones[p.id].hand).toHaveLength(hand - 2);
            expect(game.state.objects[source.objectId]?.counters.buff).toBe(i + 1);
          }
          game
            .player(actor)
            .activate(game.player(actor).cards(woodlandSquirrels, { zone: "hand" })[0]!, {
              reservePayment: [],
            });
          passEffectsStack(game);
          if (expired) advanceToMain(game, p.id, game.state.turn.number);
          game = restoreImbuedEntry(game);
          const target = q.card(champion).objectId;
          let damage = 0;
          for (let i = 0; i < 2; i++) {
            game.player(actor).activate(game.player(actor).cards(fireball, { zone: "hand" })[0]!, {
              reservePayment: pay(championClass === "MAGE" ? 2 : 4),
              targets: { "target-1": [target] },
            });
            game = restoreImbuedEntry(game);
            passEffectsStack(game);
            damage += 1 + (i === 0 && !expired ? uses * 2 : 0);
            expect(game.markedDamage(target)).toBe(damage);
          }
          expect(game.state.objects[source.objectId]?.zone).toBe("field");
          expect(game.state.stack).toHaveLength(0);
        });

import { reposition } from "../../ALC/actions/reposition.ts";
/** @covers AbjQkcN57S-a2 */
for (const actor of ["p1", "p2"])
  for (const championClass of ["MAGE", "WARRIOR", "SPIRIT"] as const)
    for (const ownCaster of [false, true])
      for (const response of [false, true])
        it(`${actor}: shroud class=${championClass}, own caster=${ownCaster}, responds to spell=${response}`, () => {
          const base = createClassBonusTestChampion(
            judasClaretIntercessor,
            true,
            "activation-discount",
          );
          const face = requireSingleFace(base);
          const champion = enableAllTestElements({
            ...base,
            layout: {
              kind: "single-faced",
              face: {
                ...face,
                typeLine: { ...face.typeLine, classes: [championClass], subtypes: [championClass] },
              },
            },
          });
          const casterId = ownCaster ? actor : actor === "p1" ? "p2" : "p1";
          const cards = [
            fireball,
            fireball,
            reposition,
            ...Array.from({ length: 12 }, () => woodlandSquirrels),
          ];
          const owner = {
            champion,
            zones: {
              field: [judasClaretIntercessor, woodlandSquirrels, trainingSword],
              hand: cards,
              "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
            },
          };
          const foe = {
            champion,
            zones: {
              field: [woodlandSquirrels],
              hand: cards,
              "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
            },
          };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: casterId === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const source = p.card(judasClaretIntercessor),
            victim = p.card(woodlandSquirrels, { zone: "field" });
          let activeCaster = casterId;
          const pay = (n: number) =>
            game
              .player(activeCaster)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, n)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          const spell = () =>
            game
              .player(activeCaster)
              .activate(game.player(activeCaster).cards(fireball, { zone: "hand" })[0]!, {
                reservePayment: pay(championClass === "MAGE" ? 2 : 4),
                targets: { "target-1": [source.objectId] },
              });
          if (response) spell();
          const wait = game.waitState();
          if (wait.kind === "opportunity" && wait.playerId !== p.id)
            game.player(wait.playerId).pass();
          const activate = (ids: (typeof source.objectId)[]) =>
            game.player(actor).activateAbility(source, "AbjQkcN57S-a2", { costSelections: [ids] });
          const before = structuredClone(game.state);
          if (championClass === "SPIRIT") {
            expect(() => activate([victim.objectId])).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          for (const ids of [
            [],
            [source.objectId],
            [p.card(trainingSword).objectId],
            [q.card(woodlandSquirrels, { zone: "field" }).objectId],
            [victim.objectId, victim.objectId],
          ]) {
            expect(() => activate(ids)).toThrow();
            expect(game.state).toEqual(before);
          }
          activate([victim.objectId]);
          expect(game.state.objects[victim.objectId]?.zone).toBe("graveyard");
          expect(game.state.objects[source.objectId]?.zone).toBe("field");
          game = restoreImbuedEntry(game);
          passEffectsStack(game);
          expect(game.markedDamage(source.objectId)).toBe(0);
          expect(game.state.objects[source.objectId]?.counters.buff).toBe(1);
          game = restoreImbuedEntry(game);
          const protectedState = structuredClone(game.state);
          expect(spell).toThrow();
          expect(game.state).toEqual(protectedState);
          game.player(activeCaster).activate(reposition, {
            reservePayment: pay(1),
            targets: { "target-1": [source.objectId] },
          });
          passEffectsStack(game);
          expect(game.state.objects[source.objectId]?.states.has("distant")).toBe(true);
          activeCaster = casterId === "p1" ? "p2" : "p1";
          advanceToMain(game, activeCaster, game.state.turn.number);
          game = restoreImbuedEntry(game);
          spell();
          passEffectsStack(game);
          expect(game.markedDamage(source.objectId)).toBe(1);
          expect(game.state.stack).toHaveLength(0);
        });
