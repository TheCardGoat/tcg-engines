import { describe } from "vitest";
import { seasideRangefinder } from "./seaside-rangefinder.ts";
import { proveRangedAlly } from "../../../testing/ranged-ally.ts";

/** @covers 5qyee9vkp8-a1 */
describe("Seaside Rangefinder Ranged", () => {
  proveRangedAlly({ card: seasideRangefinder, power: 2, ranged: 2, classBonus: false });
});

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
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { reposition } from "../../ALC/actions/reposition.ts";

/** @covers 5qyee9vkp8-a2 */
for (const actor of ["p1", "p2"])
  for (const classBonus of [false, true])
    for (const elementBonus of [false, true])
      for (const own of [false, true])
        for (const ally of [false, true])
          for (const already of [false, true])
            it(`${actor}: distant class=${classBonus} element=${elementBonus} own=${own} ally=${ally} already=${already}`, () => {
              const base = createClassBonusTestChampion(
                seasideRangefinder,
                classBonus,
                "activation-discount",
              );
              const champion = enableAllTestElements({
                ...base,
                layout: {
                  kind: "single-faced",
                  face: { ...requireSingleFace(base), elements: [elementBonus ? "WATER" : "FIRE"] },
                },
              });
              const owner = {
                champion,
                zones: {
                  graveyard: [seasideRangefinder],
                  field: [woodlandSquirrels, trainingSword],
                  hand: [
                    seasideRangefinder,
                    reposition,
                    ...Array.from({ length: 6 }, () => woodlandSquirrels),
                  ],
                  "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
                },
              };
              const foe = {
                champion,
                zones: {
                  field: [woodlandSquirrels],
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
              const source = p.card(seasideRangefinder, { zone: "graveyard" });
              const target = (own ? p : q).card(ally ? woodlandSquirrels : champion, {
                zone: "field",
              }).objectId;
              const pay = (n: number) =>
                game
                  .player(actor)
                  .cards(woodlandSquirrels, { zone: "hand" })
                  .slice(0, n)
                  .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
              const distant = () => game.state.objects[target]!.states.has("distant");
              if (already) {
                p.activate(reposition, {
                  reservePayment: pay(1),
                  targets: { "target-1": [target] },
                });
                passEffectsStack(game);
              }
              expect(distant()).toBe(already);
              const activate = (ids: (typeof target)[], n = 2) =>
                game.player(actor).activateAbility(source, "5qyee9vkp8-a2", {
                  reservePayment: pay(n),
                  targets: { "target-1": ids },
                });
              const before = structuredClone(game.state);
              if (!classBonus || !elementBonus) {
                expect(() => activate([target])).toThrow();
                expect(game.state).toEqual(before);
                return;
              }
              for (const ids of [
                [],
                [source.objectId],
                [p.card(trainingSword).objectId],
                [target, target],
              ]) {
                expect(() => activate(ids)).toThrow();
                expect(game.state).toEqual(before);
              }
              for (const n of [0, 1, 3]) {
                expect(() => activate([target], n)).toThrow();
                expect(game.state).toEqual(before);
              }
              expect(() =>
                p.activateAbility(p.card(seasideRangefinder, { zone: "hand" }), "5qyee9vkp8-a2", {
                  reservePayment: pay(2),
                  targets: { "target-1": [target] },
                }),
              ).toThrow();
              expect(game.state).toEqual(before);
              const memory = game.state.zones[p.id].memory.length;
              activate([target]);
              expect(game.state.zones[p.id].memory).toHaveLength(memory + 2);
              expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
              expect(distant()).toBe(already);
              game = restoreImbuedEntry(game);
              passEffectsStack(game);
              expect(distant()).toBe(true);
              for (const player of [p, q])
                for (const card of [champion, woodlandSquirrels]) {
                  const id = player.card(card, { zone: "field" }).objectId;
                  if (id !== target)
                    expect(game.state.objects[id]?.states.has("distant")).toBe(false);
                }
              game = restoreImbuedEntry(game);
              expect(distant()).toBe(true);
              advanceToMain(game, q.id);
              expect(distant()).toBe(!own);
              game = restoreImbuedEntry(game);
              advanceToMain(game, p.id, game.state.turn.number);
              expect(distant()).toBe(false);
              expect(game.state.stack).toHaveLength(0);
            });
