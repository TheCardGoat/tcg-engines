import { describe } from "vitest";
import { lunarConduit } from "./lunar-conduit.ts";

import { proveClassBonusMaterializationDiscount } from "../../../testing/class-bonus-materialization-discount.ts";

/** @covers 0yetaebjlw-a1 */
describe("lunarConduit — Class Bonus materialization discount", () => {
  proveClassBonusMaterializationDiscount(lunarConduit, false);
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { spellDamageTarget } from "../../../testing/activated-spell-fixtures.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

/** @covers 0yetaebjlw-a3 */
describe("Lunar Conduit — charge damage then counter removal", () => {
  for (const actor of ["p1", "p2"])
    for (const initial of [0, 1, 3])
      for (const delta of [-1, 0, 2])
        for (const own of [false, true])
          for (const targetChampion of [false, true])
            it(`${actor}: charges=${initial}, response=${delta}, own=${own}, champion=${targetChampion}`, () => {
              const other = actor === "p1" ? "p2" : "p1";
              const champion = createClassBonusTestChampion(
                lunarConduit,
                false,
                "activation-discount",
              );
              const ally = spellDamageTarget(false),
                protectedAlly = spellDamageTarget(true);
              // Explicit synthetic counter changes isolate the real ability's resolution amount.
              const add = entryConditionResponse(`lunar-initial-${initial}`, {
                kind: "add-counter",
                subject: {
                  kind: "each",
                  collection: {
                    zones: ["field"],
                    player: "controller",
                    filter: { kind: "type", oneOf: ["ITEM"] },
                  },
                },
                counter: { named: "charge" },
                amount: initial,
              });
              const response = entryConditionResponse(`lunar-response-${delta}`, {
                kind: delta < 0 ? "remove-counter" : "add-counter",
                subject: {
                  kind: "each",
                  collection: {
                    zones: ["field"],
                    player: "controller",
                    filter: { kind: "type", oneOf: ["ITEM"] },
                  },
                },
                counter: { named: "charge" },
                amount: Math.abs(delta),
              });
              let game = GrandArchiveTestEngine.startFixture({
                playerOne: {
                  id: actor,
                  champion,
                  zones: {
                    field: [lunarConduit, ally, protectedAlly],
                    hand: [add, response, ...Array.from({ length: 8 }, () => woodlandSquirrels)],
                  },
                },
                playerTwo: {
                  id: other,
                  champion,
                  zones: { field: [lunarConduit, ally, protectedAlly] },
                },
              });
              const source = game.player(actor).card(lunarConduit).objectId;
              const targetCard = targetChampion ? champion : ally;
              const target = game.player(own ? actor : other).card(targetCard).objectId;
              const charges = () => game.state.objects[source]!.counters["named:charge"] ?? 0;
              if (initial) {
                game.player(actor).activate(add);
                passEffectsStack(game);
              }
              expect(charges()).toBe(initial);
              const pay = (count: number) =>
                game
                  .player(actor)
                  .cards(woodlandSquirrels, { zone: "hand" })
                  .slice(0, count)
                  .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
              const activate = (targets = [target], cost = 3) =>
                game.player(actor).activateAbility(lunarConduit, "0yetaebjlw-a3", {
                  targets: { "target-1": targets },
                  reservePayment: pay(cost),
                });
              const before = game.state;
              for (const targets of [
                [],
                [target, target],
                [source],
                [game.player(actor).card(protectedAlly).objectId],
                [game.player(other).card(protectedAlly).objectId],
              ]) {
                expect(() => activate(targets)).toThrow();
                expect(game.state).toEqual(before);
              }
              expect(() => activate([target], 2)).toThrow();
              expect(game.state).toEqual(before);
              const payment = pay(3);
              activate();
              expect(game.state.objects[source]!.states.has("rested")).toBe(true);
              expect(charges()).toBe(initial);
              for (const selected of payment)
                expect(game.state.objects[selected.cardId]!.zone).toBe("memory");
              if (delta) {
                game.player(actor).activate(response);
                for (let step = 0; step < 8 && game.state.stack.length > 1; step++) {
                  const wait = game.waitState();
                  if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
                  game.player(wait.playerId).pass();
                }
                expect(game.state.stack).toHaveLength(1);
              }
              const atResolution = Math.max(0, initial + delta);
              expect(charges()).toBe(atResolution);
              expect(game.markedDamage(target)).toBe(0);
              game = GrandArchiveTestEngine.fromState(
                game.program,
                restoreGrandArchiveMatchSnapshot(
                  game.program,
                  JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
                ),
              );
              passEffectsStack(game);
              expect(game.markedDamage(target)).toBe(atResolution);
              expect(charges()).toBe(Math.max(0, atResolution - 1));
              expect(
                game.state.objects[game.player(other).card(lunarConduit).objectId]!.counters[
                  "named:charge"
                ] ?? 0,
              ).toBe(0);
              expect(
                game.markedDamage(game.player(own ? other : actor).card(targetCard).objectId),
              ).toBe(0);
              expect(pay(3)).toHaveLength(3);
              const rested = game.state;
              expect(() => activate()).toThrow();
              expect(game.state).toEqual(rested);
            });
});

import { astraSight } from "../../ALC/actions/astra-sight.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";

/** @covers 0yetaebjlw-a2 */
describe("Lunar Conduit — charge on own Astra card activation", () => {
  for (const actor of ["p1", "p2"])
    for (const own of [false, true])
      for (const astra of [false, true])
        for (const onField of [false, true])
          it(`${actor}: own activation=${own}, Astra=${astra}, source field=${onField}`, () => {
            const other = actor === "p1" ? "p2" : "p1";
            const champion = enableAllTestElements(
              createClassBonusTestChampion(lunarConduit, false, "activation-discount"),
            );
            let game = GrandArchiveTestEngine.startFixture({
              firstPlayer: own ? "playerOne" : "playerTwo",
              playerOne: {
                id: actor,
                champion,
                zones: {
                  field: onField ? [lunarConduit] : [],
                  banishment: onField ? [] : [lunarConduit],
                  hand: [astraSight, woodlandSquirrels],
                  "main-deck": [woodlandSquirrels],
                },
              },
              playerTwo: {
                id: other,
                champion,
                zones: {
                  field: [lunarConduit],
                  hand: [astraSight, woodlandSquirrels],
                  "main-deck": [woodlandSquirrels],
                },
              },
            });
            const source = game.player(actor).card(lunarConduit).objectId;
            const opposite = game.player(other).card(lunarConduit).objectId;
            const caster = own ? actor : other;
            const card = game
              .player(caster)
              .card(astra ? astraSight : woodlandSquirrels, { zone: "hand" });
            game.player(caster).activate(card);
            // The charge is caused by activation; the original card remains unresolved below it.
            expect(game.state.objects[source]!.counters["named:charge"] ?? 0).toBe(0);
            expect(game.state.objects[opposite]!.counters["named:charge"] ?? 0).toBe(0);
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
              ),
            );
            for (let step = 0; step < 8 && game.state.stack.length > 1; step++) {
              const wait = game.waitState();
              if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
              game.player(wait.playerId).pass();
            }
            expect(game.state.stack).toHaveLength(1);
            expect(game.state.objects[card.objectId]!.zone).toBe("effects-stack");
            expect(game.state.objects[source]!.counters["named:charge"] ?? 0).toBe(
              astra && own && onField ? 1 : 0,
            );
            expect(game.state.objects[opposite]!.counters["named:charge"] ?? 0).toBe(
              astra && !own ? 1 : 0,
            );
          });
});
