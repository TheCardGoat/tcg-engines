import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { aeneanFlurryOfFire } from "./aenean-flurry-of-fire.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import {
  createClassBonusTestChampion,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";

/** @covers 6Sv5qIpglQ-a1 @covers 6Sv5qIpglQ-a2 */
describe("Aenean Flurry of Fire — separate damage instances and bonus gates", () => {
  for (const actor of ["p1", "p2"])
    for (const matching of [false, true])
      for (const level of [4, 5, 6])
        for (const targetKind of [
          "own-champion",
          "opposing-champion",
          "own-ally",
          "opposing-ally",
        ] as const)
          it(`${actor}: matching=${matching}, level=${level}, target=${targetKind}`, () => {
            const other = actor === "p1" ? "p2" : "p1";
            // Blank class/level champions isolate both printed restrictions.
            const champion = grantTestChampionLevel(
              createClassBonusTestChampion(aeneanFlurryOfFire, matching, "activation-discount"),
              level,
            );
            const zones = { field: [giantTortoise, trainingSword], graveyard: [woodlandSquirrels] };
            let game = GrandArchiveTestEngine.startFixture({
              playerOne: {
                id: actor,
                champion,
                zones: {
                  ...zones,
                  hand: [aeneanFlurryOfFire, woodlandSquirrels, woodlandSquirrels],
                },
              },
              playerTwo: { id: other, champion, zones },
            });
            const p = game.player(actor);
            const targetPlayer = targetKind.startsWith("own") ? actor : other;
            const target = game
              .player(targetPlayer)
              .card(targetKind.endsWith("champion") ? champion : giantTortoise).objectId;
            const source = p.card(aeneanFlurryOfFire).objectId;
            const reservePayment = p
              .cards(woodlandSquirrels, { zone: "hand" })
              .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
            const before = game.state;
            expect(() =>
              p.activate(aeneanFlurryOfFire, {
                reservePayment: reservePayment.slice(0, 1),
                targets: { "target-1": [target] },
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
            for (const invalid of [
              [],
              [target, target],
              [p.card(trainingSword).objectId],
              [p.card(woodlandSquirrels, { zone: "graveyard" }).objectId],
            ]) {
              expect(() =>
                p.activate(aeneanFlurryOfFire, {
                  reservePayment,
                  targets: { "target-1": invalid },
                }),
              ).toThrow();
              expect(game.state).toEqual(before);
            }
            p.activate(aeneanFlurryOfFire, { reservePayment, targets: { "target-1": [target] } });
            expect(game.markedDamage(target)).toBe(0);
            const historyStart = game.state.eventHistory.length;
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
              ),
            );
            passEffectsStack(game);
            const expected = matching && level >= 5 ? 4 : 2;
            expect(game.markedDamage(target)).toBe(expected);
            const hits = game.state.eventHistory
              .slice(historyStart)
              .filter((event) => event.type === "damage-marked");
            expect(hits).toHaveLength(expected);
            for (const hit of hits)
              expect(hit).toMatchObject({ objectId: target, sourceId: source, amount: 1 });
            for (const player of [actor, other])
              for (const card of [champion, giantTortoise]) {
                const ref = game.player(player).card(card);
                if (ref.objectId !== target) expect(game.markedDamage(ref.objectId)).toBe(0);
              }
            expect(
              game.player(actor).card(aeneanFlurryOfFire, { zone: "graveyard" }).objectId,
            ).toBe(source);
            expect(game.state.decision).toBeNull();
          });
});
