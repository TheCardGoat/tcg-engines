import { expect, it } from "vitest";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { requireSingleFace } from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { phantasmagoria } from "../masteries/phantasmagoria.ts";
import { rosewingedHollow } from "./rosewinged-hollow.ts";

/** @covers 6S1LLrBfBU-a1 */
for (const actor of ["p1", "p2"])
  for (const alice of [false, true])
    for (const fire of [false, true])
      for (const haunt of [4, 5, 6])
        for (const mastery of [false, true])
          for (const specters of [false, true])
            it(`${actor}: Alice=${alice}, fire=${fire}, mastery=${mastery}, haunt=${haunt}, specters=${specters}`, () => {
              const base = lineageTestChampion(alice ? "Alice" : "Other", 0);
              const champion: GrandArchiveCard<GrandArchiveAbilityDefinition> = {
                ...base,
                layout: {
                  kind: "single-faced",
                  face: {
                    ...requireSingleFace(base),
                    elements: fire ? ["FIRE"] : ["WATER"],
                    abilities: [
                      {
                        id: "hollow-setup-a1",
                        kind: "activated",
                        activation: "ability",
                        text: "Establish mastery and haunt count for the test.",
                        cost: { kind: "pay-reserve", amount: 0 },
                        effect: {
                          kind: "sequence",
                          effects: [
                            {
                              kind: "gain-mastery",
                              player: "controller",
                              mastery: "Phantasmagoria",
                            },
                            {
                              kind: "add-counter",
                              subject: {
                                kind: "mastery",
                                player: "controller",
                                name: "Phantasmagoria",
                              },
                              counter: { named: "haunt" },
                              amount: haunt,
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
              };
              let game = GrandArchiveTestEngine.startFixture({
                definitions: [phantasmagoria],
                firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
                playerOne: {
                  id: "p1",
                  champion,
                  zones: {
                    graveyard: [rosewingedHollow],
                    field: [
                      ...(specters ? [rosewingedHollow, rosewingedHollow] : []),
                      woodlandSquirrels,
                    ],
                    hand: Array.from({ length: 4 }, () => woodlandSquirrels),
                    "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
                  },
                },
                playerTwo: {
                  id: "p2",
                  champion,
                  zones: {
                    graveyard: [rosewingedHollow],
                    field: [
                      ...(specters ? [rosewingedHollow, rosewingedHollow] : []),
                      woodlandSquirrels,
                    ],
                    hand: Array.from({ length: 4 }, () => woodlandSquirrels),
                    "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
                  },
                },
              });
              if (mastery) {
                game.player(actor).activateAbility(champion, "hollow-setup-a1");
                passEffectsStack(game);
              }
              const p = game.player(actor),
                q = game.player(actor === "p1" ? "p2" : "p1");
              const source = p.card(rosewingedHollow, { zone: "graveyard" });
              const payment = p
                .cards(woodlandSquirrels, { zone: "hand" })
                .slice(0, 2)
                .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
              const before = game.state;
              if (!alice || !fire) {
                expect(() =>
                  p.activateAbility(source, "6S1LLrBfBU-a1", { reservePayment: payment }),
                ).toThrow();
                expect(game.state).toEqual(before);
                return;
              }
              expect(() =>
                p.activateAbility(source, "6S1LLrBfBU-a1", { reservePayment: payment.slice(0, 1) }),
              ).toThrow();
              expect(game.state).toEqual(before);
              if (specters)
                expect(() =>
                  p.activateAbility(
                    p.cards(rosewingedHollow, { zone: "field" })[0]!,
                    "6S1LLrBfBU-a1",
                    {
                      reservePayment: payment,
                    },
                  ),
                ).toThrow();
              expect(game.state).toEqual(before);
              p.activateAbility(source, "6S1LLrBfBU-a1", { reservePayment: payment });
              expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
              expect(p.zone("memory")).toHaveLength(2);
              expect(game.state.players[p.id]!.mastery?.counters["named:haunt"]).toBe(
                mastery ? haunt : undefined,
              );
              game = GrandArchiveTestEngine.fromState(
                game.program,
                restoreGrandArchiveMatchSnapshot(
                  game.program,
                  JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
                ),
              );
              passEffectsStack(game);
              expect(game.state.players[p.id]!.mastery?.counters["named:haunt"]).toBe(
                mastery ? haunt + 1 : undefined,
              );
              const allies = game.player(actor).cards(rosewingedHollow, { zone: "field" });
              const power = (id: typeof source.objectId) =>
                deriveGrandArchiveNumericProperty(game.state.objects[id]!, "power", {
                  program: game.program,
                  state: game.state,
                  controllerId: p.id,
                  bindings: {},
                });
              const active = mastery && haunt >= 5 && specters;
              if (active) {
                expect(game.state.decision?.kind).toBe("resolve-effect-choice");
                const unchanged = game.state;
                for (const invalid of [
                  [],
                  [source.objectId],
                  [q.cards(rosewingedHollow, { zone: "field" })[0]!.objectId],
                  [p.card(woodlandSquirrels, { zone: "field" }).objectId],
                  [allies[0]!.objectId, allies[1]!.objectId],
                ]) {
                  expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
                  expect(game.state).toEqual(unchanged);
                }
                answerDecision(game, "resolve-effect-choice", [allies[0]!.objectId]);
                passEffectsStack(game);
              }
              expect(game.state.decision).toBeNull();
              if (specters) expect(power(allies[0]!.objectId)).toBe(active ? 4 : 2);
              if (specters) expect(power(allies[1]!.objectId)).toBe(2);
              expect(game.state.players[q.id]!.mastery).toBeUndefined();
              const turn = game.state.turn.number;
              for (let i = 0; i < 128; i++) {
                if (game.state.turn.number > turn && game.state.turn.phase === "main") break;
                if (game.state.decision?.kind === "resolve-optional-effect")
                  answerDecision(game, "resolve-optional-effect", false);
                else {
                  const wait = game.waitState();
                  if (wait.kind === "materialization-choice")
                    game.player(wait.playerId).execute({ move: "skip-materialization" });
                  else if (wait.kind === "opportunity") game.player(wait.playerId).pass();
                  else throw new Error(`Unexpected ${wait.kind}`);
                }
              }
              expect(game.state.turn.number).toBeGreaterThan(turn);
              if (specters) expect(power(allies[0]!.objectId)).toBe(2);
            });
