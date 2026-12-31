import { describe, expect, it } from "vitest";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { beaconKnight } from "./beacon-knight.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
/** @covers sucwQ9or0n-a2 */
describe("Beacon Knight — one buff per grouped regalia entry", () => {
  for (const owner of ["p1", "p2"])
    for (const matching of [false, true])
      for (const ownEntry of [false, true])
        for (const count of [0, 1, 3])
          it(`${owner}, class=${matching}, own entry=${ownEntry}, regalia=${count}`, () => {
            const base = enableAllTestElements(
              createClassBonusTestChampion(beaconKnight, matching, "activation-discount"),
            );
            const champion: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
              ...base,
              layout: {
                kind: "single-faced",
                face: {
                  ...requireSingleFace(base),
                  abilities: [
                    ...requireSingleFace(base).abilities,
                    {
                      id: "beacon-fixture-a1",
                      kind: "activated",
                      activation: "ability",
                      text: "Test: Put all your banished cards onto the field together.",
                      cost: { kind: "pay-reserve", amount: 0 },
                      effect: {
                        kind: "move",
                        subject: {
                          kind: "each",
                          collection: { zones: ["banishment"], player: "controller" },
                        },
                        from: "banishment",
                        destination: { zone: "field" },
                      },
                    },
                  ],
                },
              },
            };
            const actor = ownEntry ? owner : owner === "p1" ? "p2" : "p1";
            const player = (id: string) => ({
              id,
              champion,
              zones: {
                field: id === owner ? [beaconKnight] : [],
                banishment:
                  id === actor
                    ? [woodlandSquirrels, ...Array.from({ length: count }, () => trainingSword)]
                    : [],
              },
            });
            const game = GrandArchiveTestEngine.startFixture({
              firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
              playerOne: player("p1"),
              playerTwo: player("p2"),
            });
            const p = game.player(owner),
              source = p.card(beaconKnight);
            game.player(actor).activateAbility(champion, "beacon-fixture-a1");
            resolveEntryTop(game);
            const enabled = matching && ownEntry && count > 0;
            expect(game.state.decision).toBeNull();
            expect(game.state.stack).toHaveLength(enabled ? 1 : 0);
            const copy = restoreImbuedEntry(game);
            for (const current of [game, copy]) {
              passEffectsStack(current);
              expect(current.state.objects[source.objectId]?.counters.buff ?? 0).toBe(
                enabled ? 1 : 0,
              );
              expect(current.player(actor).cards(trainingSword, { zone: "field" })).toHaveLength(
                count,
              );
              expect(
                current.player(actor).cards(woodlandSquirrels, { zone: "field" }),
              ).toHaveLength(1);
              expect(current.state.stack).toHaveLength(0);
            }
            expect(copy.state).toEqual(game.state);
          });
});
