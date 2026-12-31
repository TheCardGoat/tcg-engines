import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { windSurgeEmitter } from "./wind-surge-emitter.ts";
import { aeneanWard } from "../actions/aenean-ward.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";

/** @covers Y8s7XGHqHk-a1 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const history of ["none", "own", "pending", "opponent", "previous", "buff-response"])
      for (const own of [false, true])
        it(`${actor}: class=${bonus}, Aenean=${history}, own target=${own}`, () => {
          const setup = entryConditionResponse("emitter-buffed", {
            kind: "add-counter",
            counter: "buff",
            amount: 1,
            subject: {
              kind: "each",
              collection: {
                zones: ["field"],
                player: "each-player",
                filter: { kind: "name", value: "Woodland Squirrels", match: "exact" },
              },
            },
          });
          const responseBuff = entryConditionResponse("emitter-response-buff", {
            kind: "add-counter",
            counter: "buff",
            amount: 1,
            subject: {
              kind: "each",
              collection: {
                zones: ["field"],
                player: "each-player",
                filter: { kind: "type", oneOf: ["ALLY"] },
              },
            },
          });
          const champion = createClassBonusTestChampion(
            windSurgeEmitter,
            bonus,
            "activation-discount",
          );
          const owner = {
            champion,
            zones: {
              field: [windSurgeEmitter, giantTortoise, woodlandSquirrels],
              hand: [
                setup,
                responseBuff,
                aeneanWard,
                ...Array.from({ length: 10 }, () => woodlandSquirrels),
              ],
              "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
            },
          };
          const foe = {
            champion,
            zones: {
              field: [giantTortoise],
              hand: [aeneanWard, woodlandSquirrels],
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
          const source = p.card(windSurgeEmitter).objectId;
          const target = (own ? p : q).card(giantTortoise).objectId;
          const other = (own ? q : p).card(giantTortoise).objectId;
          const buffed = p.card(woodlandSquirrels, { zone: "field" }).objectId;
          p.activate(setup);
          passEffectsStack(game);
          const pay = (id: string, n: number) =>
            game
              .player(id)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, n)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          if (history !== "none" && history !== "buff-response") {
            const caster = history === "opponent" ? q : p;
            if (history === "opponent") p.pass();
            caster.activate(aeneanWard, {
              reservePayment: pay(caster.id, 1),
              targets: { "target-1": [caster.card(champion).objectId] },
            });
            if (history !== "pending") passEffectsStack(game);
            if (history === "previous") advanceToMain(game, p.id, game.state.turn.number);
          }
          const cost = history === "own" || history === "pending" ? 0 : 4;
          const before = structuredClone(game.state);
          for (const invalid of [
            [],
            [source],
            [p.card(champion).objectId],
            [buffed],
            [target, other],
          ]) {
            expect(() =>
              game.player(actor).activateAbility(windSurgeEmitter, "Y8s7XGHqHk-a1", {
                reservePayment: pay(actor, cost),
                targets: { "target-ally": invalid },
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
          }
          if (!bonus) {
            expect(() =>
              game.player(actor).activateAbility(windSurgeEmitter, "Y8s7XGHqHk-a1", {
                reservePayment: pay(actor, cost),
                targets: { "target-ally": [target] },
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          for (const wrongCost of cost === 0 ? [1] : [0, 3, 5]) {
            expect(() =>
              game.player(actor).activateAbility(windSurgeEmitter, "Y8s7XGHqHk-a1", {
                reservePayment: pay(actor, wrongCost),
                targets: { "target-ally": [target] },
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
          }
          const memory = game.state.zones[p.id].memory.length;
          game.player(actor).activateAbility(windSurgeEmitter, "Y8s7XGHqHk-a1", {
            reservePayment: pay(actor, cost),
            targets: { "target-ally": [target] },
          });
          expect(game.state.zones[p.id].memory).toHaveLength(memory + cost);
          expect(game.state.objects[source]?.states.has("rested")).toBe(true);
          expect(game.state.objects[target]?.counters.buff ?? 0).toBe(0);
          const paid = structuredClone(game.state);
          expect(() =>
            game.player(actor).activateAbility(windSurgeEmitter, "Y8s7XGHqHk-a1", {
              reservePayment: pay(actor, cost),
              targets: { "target-ally": [other] },
            }),
          ).toThrow();
          expect(game.state).toEqual(paid);
          if (history === "buff-response") game.player(actor).activate(responseBuff);
          game = restoreImbuedEntry(game);
          passEffectsStack(game);
          expect(game.state.objects[target]?.counters.buff).toBe(1);
          expect(game.state.objects[other]?.counters.buff ?? 0).toBe(
            history === "buff-response" ? 1 : 0,
          );
          expect(game.state.objects[buffed]?.counters.buff).toBe(
            history === "buff-response" ? 2 : 1,
          );
          expect(game.state.objects[source]?.states.has("rested")).toBe(true);
          expect(game.state.stack).toHaveLength(0);
          expect(game.state.decision).toBeNull();
        });
