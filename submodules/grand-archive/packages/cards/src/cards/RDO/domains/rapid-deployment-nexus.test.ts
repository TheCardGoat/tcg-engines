import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { rapidDeploymentNexus } from "./rapid-deployment-nexus.ts";
import { oasisTradingPost } from "../../ALC/domains/oasis-trading-post.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

/** @covers AGXBh74UEp-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const durability of [2, 3, 4, 9])
      for (const own of [false, true])
        for (const targetRested of [false, true])
          for (const sourceRested of [false, true])
            it(`${actor}: class=${bonus}, durability=${durability}, own=${own}, target rested=${targetRested}, source rested=${sourceRested}`, () => {
              const champion = enableAllTestElements(
                createClassBonusTestChampion(rapidDeploymentNexus, bonus, "activation-discount"),
              );
              const setup = entryConditionResponse(
                `nexus-${durability}-${targetRested}-${sourceRested}`,
                {
                  kind: "sequence",
                  effects: [
                    {
                      kind: "remove-counter",
                      subject: {
                        kind: "each",
                        collection: {
                          zones: ["field"],
                          player: "controller",
                          filter: { kind: "name", value: "Rapid Deployment Nexus" },
                        },
                      },
                      counter: "durability",
                      amount: 9 - durability,
                    },
                    {
                      kind: targetRested ? "rest" : "wake",
                      subject: {
                        kind: "each",
                        collection: {
                          zones: ["field"],
                          player: "each-player",
                          filter: { kind: "name", value: "Oasis Trading Post" },
                        },
                      },
                    },
                    {
                      kind: sourceRested ? "rest" : "wake",
                      subject: {
                        kind: "each",
                        collection: {
                          zones: ["field"],
                          player: "controller",
                          filter: { kind: "name", value: "Rapid Deployment Nexus" },
                        },
                      },
                    },
                  ],
                },
              );
              const owner = {
                champion,
                zones: {
                  field: [rapidDeploymentNexus, oasisTradingPost, woodlandSquirrels],
                  hand: [setup],
                },
              };
              const foe = { champion, zones: { field: [oasisTradingPost] } };
              let game = GrandArchiveTestEngine.startFixture({
                firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
                playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
                playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
              });
              const p = game.player(actor),
                q = game.player(actor === "p1" ? "p2" : "p1");
              const source = p.card(rapidDeploymentNexus),
                target = (own ? p : q).card(oasisTradingPost),
                other = (own ? q : p).card(oasisTradingPost);
              p.activate(setup);
              passEffectsStack(game);
              expect(game.state.objects[source.objectId]?.counters.durability).toBe(durability);
              const activate = (ids: (typeof target.objectId)[]) =>
                game
                  .player(actor)
                  .activateAbility(source, "AGXBh74UEp-a2", { targets: { "target-1": ids } });
              const before = structuredClone(game.state);
              if (!bonus || durability < 3 || sourceRested) {
                expect(() => activate([target.objectId])).toThrow();
                expect(game.state).toEqual(before);
                return;
              }
              for (const ids of [
                [],
                [source.objectId],
                [p.card(champion).objectId],
                [p.card(woodlandSquirrels).objectId],
                [target.objectId, other.objectId],
              ]) {
                expect(() => activate(ids)).toThrow();
                expect(game.state).toEqual(before);
              }
              activate([target.objectId]);
              expect(game.state.objects[target.objectId]?.states.has("rested")).toBe(targetRested);
              expect(game.state.objects[source.objectId]?.zone).toBe(
                durability === 3 ? "graveyard" : "field",
              );
              if (durability > 3) {
                expect(game.state.objects[source.objectId]?.counters.durability).toBe(
                  durability - 3,
                );
                expect(game.state.objects[source.objectId]?.states.has("rested")).toBe(true);
              }
              const paid = structuredClone(game.state);
              expect(() => activate([other.objectId])).toThrow();
              expect(game.state).toEqual(paid);
              game = restoreImbuedEntry(game);
              passEffectsStack(game);
              for (let snapshot = 0; snapshot < 2; snapshot++) {
                expect(game.state.objects[target.objectId]?.states.has("rested")).toBe(false);
                expect(game.state.objects[other.objectId]?.states.has("rested")).toBe(targetRested);
                expect(game.state.objects[source.objectId]?.zone).toBe(
                  durability === 3 ? "graveyard" : "field",
                );
                expect(game.state.stack).toHaveLength(0);
                game = restoreImbuedEntry(game);
              }
            });
