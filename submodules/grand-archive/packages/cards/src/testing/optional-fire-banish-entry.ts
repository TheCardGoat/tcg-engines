import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grandArchiveTestFace,
  requireSingleFace,
} from "./class-bonus-test-champion.ts";
import { answerDecision, advanceToMain, passEffectsStack } from "./decisions.ts";
import { fireball } from "../cards/DOA/actions/fireball.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { singeingLeap } from "../cards/PTM/actions/singeing-leap.ts";
import { direwolf } from "../cards/HVN/tokens/direwolf.ts";

export function proveOptionalFireBanishEntry(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  reserve: number,
  empower: boolean,
) {
  for (const actor of ["p1", "p2"])
    for (const championClass of ["SPIRIT" as const, ...grandArchiveTestFace(card).typeLine.classes])
      for (const mode of ["empty", "decline", "choose"] as const)
        for (const expired of empower ? [false, true] : [false])
          it(`${actor}: class=${championClass}, banish=${mode}, expired=${expired}`, () => {
            const other = actor === "p1" ? "p2" : "p1";
            const matching = championClass !== "SPIRIT";
            const base = enableAllTestElements(
              createClassBonusTestChampion(card, matching, "activation-discount"),
            );
            const face = requireSingleFace(base);
            const champion: typeof base = {
              ...base,
              layout: {
                kind: "single-faced" as const,
                face: {
                  ...face,
                  typeLine: {
                    ...face.typeLine,
                    classes: [championClass],
                    subtypes: [championClass],
                  },
                },
              },
            };
            let game = GrandArchiveTestEngine.startFixture({
              definitions: [direwolf],
              playerOne: {
                id: actor,
                champion,
                zones: {
                  hand: [
                    card,
                    fireball,
                    fireball,
                    singeingLeap,
                    ...Array.from({ length: 15 }, () => woodlandSquirrels),
                  ],
                  graveyard: [
                    woodlandSquirrels,
                    ...(mode === "empty" ? [] : [fireball, singeingLeap]),
                  ],
                  "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
                },
              },
              playerTwo: {
                id: other,
                champion,
                zones: {
                  graveyard: [fireball],
                  "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
                },
              },
            });
            const p = game.player(actor),
              q = game.player(other);
            const foe = q.card(champion).objectId;
            const eligible = p.cards(fireball, { zone: "graveyard" }).map((c) => c.objectId);
            p.activate(card, {
              reservePayment: p
                .cards(woodlandSquirrels, { zone: "hand" })
                .slice(0, reserve)
                .map((c) => ({ kind: "card", cardId: c.objectId })),
            });
            passEffectsStack(game);
            if (matching && mode !== "empty") {
              expect(game.state.decision?.kind).toBe("resolve-optional-effect");
              answerDecision(game, "resolve-optional-effect", mode === "choose");
              passEffectsStack(game);
              if (mode === "choose") {
                expect(game.state.decision?.kind).toBe("resolve-effect-choice");
                const before = game.state;
                for (const invalid of [
                  [],
                  [p.card(woodlandSquirrels, { zone: "graveyard" }).objectId],
                  [q.card(fireball).objectId],
                  [p.cards(fireball, { zone: "hand" })[0]!.objectId],
                  [eligible[0]!, eligible[0]!],
                ]) {
                  expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
                  expect(game.state).toEqual(before);
                }
                game = GrandArchiveTestEngine.fromState(
                  game.program,
                  restoreGrandArchiveMatchSnapshot(
                    game.program,
                    JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
                  ),
                );
                answerDecision(game, "resolve-effect-choice", eligible);
                passEffectsStack(game);
              }
            } else if (game.state.decision?.kind === "resolve-optional-effect") {
              // If an empty optional instruction is presented, accepting it must not grant its consequence.
              answerDecision(game, "resolve-optional-effect", true);
              passEffectsStack(game);
            }
            expect(game.state.decision).toBeNull();
            const success = matching && mode === "choose";
            if (eligible.length)
              expect(game.state.objects[eligible[0]!]!.zone).toBe(
                success ? "banishment" : "graveyard",
              );
            expect(game.player(other).cards(fireball, { zone: "graveyard" })).toHaveLength(1);
            if (mode !== "empty")
              expect(game.player(actor).cards(singeingLeap, { zone: "graveyard" })).toHaveLength(1);
            expect(game.player(actor).cards(direwolf, { zone: "field" })).toHaveLength(
              !empower && success ? 1 : 0,
            );
            expect(game.player(other).cards(direwolf, { zone: "field" })).toHaveLength(0);
            if (empower) {
              const fresh = game.player(actor);
              const pay = (amount: number) =>
                fresh
                  .cards(woodlandSquirrels, { zone: "hand" })
                  .slice(0, amount)
                  .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
              fresh.activate(singeingLeap, { reservePayment: pay(1) });
              passEffectsStack(game);
              if (expired) advanceToMain(game, actor, game.state.turn.number);
              for (const [index, spell] of fresh.cards(fireball, { zone: "hand" }).entries()) {
                fresh.activate(spell, {
                  reservePayment: pay(championClass === "MAGE" ? 2 : 4),
                  targets: { "target-1": [foe] },
                });
                passEffectsStack(game);
                expect(game.state.objects[foe]!.damage).toBe(
                  index + 1 + (success && !expired ? 2 : 0),
                );
              }
            }
          });
}
