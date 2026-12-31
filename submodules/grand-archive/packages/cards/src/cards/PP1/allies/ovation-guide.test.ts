import { describe, expect, it } from "vitest";

import { ovationGuide } from "./ovation-guide.ts";

import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import type { GrandArchivePantheonPlayerSetup } from "@tcg/grand-archive-engine/runtime";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import type { GrandArchiveCard, GrandArchiveAbilityDefinition } from "@tcg/grand-archive-types";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { lesserBoonOfDistance } from "../../PP1/boons/lesser-boon-of-distance.ts";
import { greaterBoonOfDetachment } from "../../PP1/boons/greater-boon-of-detachment.ts";
import { pantheonBarrier } from "../../PP1/tokens/pantheon-barrier.ts";
import { requireSingleFace } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";

import { lineageTestChampion } from "../../../testing/champion-lineage.ts";

/** @covers R4IZe3rh4V-a1 */
describe("Ovation Guide — opposing materialization and controller reward", () => {
  for (const actor of ["p1", "p2", "p3"])
    for (const target of ["p1", "p2", "p3"].filter((id) => id !== actor))
      for (const choice of ["accept", "decline", "ineligible", "unpayable"] as const)
        it(`${actor} offers ${target}: ${choice}`, () => {
          const base = lineageTestChampion("Ovation", 0);
          const nextBase = lineageTestChampion("Ovation", choice === "ineligible" ? 2 : 1);
          const next: GrandArchiveCard<GrandArchiveAbilityDefinition> = {
            ...nextBase,
            layout: {
              kind: "single-faced",
              face: {
                ...requireSingleFace(nextBase),
                cost: { kind: "memory", amount: choice === "unpayable" ? 2 : 1 },
              },
            },
          };
          const champion: GrandArchiveCard<GrandArchiveAbilityDefinition> = {
            ...base,
            layout: {
              kind: "single-faced",
              face: {
                ...requireSingleFace(base),
                abilities: [
                  {
                    id: "ovation-setup-a1",
                    kind: "activated",
                    activation: "ability",
                    text: "Provide actual Guide, reserve payment and opposing memory.",
                    cost: { kind: "pay-reserve", amount: 0 },
                    effect: {
                      kind: "sequence",
                      effects: [
                        {
                          kind: "generate",
                          card: ovationGuide.canonicalId,
                          player: "controller",
                          destination: { zone: "hand" },
                        },
                        ...[1, 2, 3].map(() => ({
                          kind: "generate" as const,
                          card: woodlandSquirrels.canonicalId,
                          player: "controller" as const,
                          destination: { zone: "hand" as const },
                        })),
                        {
                          kind: "for-each-player",
                          players: "each-player",
                          bindEachAs: "recipient",
                          effect: {
                            kind: "generate",
                            card: woodlandSquirrels.canonicalId,
                            player: { binding: "recipient" },
                            destination: { zone: "memory" },
                          },
                        },
                      ],
                    },
                  },
                ],
              },
            },
          };
          const setup = (id: string): GrandArchivePantheonPlayerSetup => ({
            id,
            name: id,
            startingChampionDefinitionId: champion.canonicalId,
            mainDeck: [{ definitionId: woodlandSquirrels.canonicalId, count: 40 }],
            materialDeck: [
              { definitionId: champion.canonicalId, count: 1 },
              { definitionId: next.canonicalId, count: 1 },
            ],
            pantheon: {
              lesserBoonDefinitionId: lesserBoonOfDistance.canonicalId,
              greaterBoonDefinitionId: greaterBoonOfDetachment.canonicalId,
              barrierDefinitionId: pantheonBarrier.canonicalId,
            },
          });
          let game = GrandArchiveTestEngine.start(
            [
              champion,
              next,
              ovationGuide,
              woodlandSquirrels,
              lesserBoonOfDistance,
              greaterBoonOfDetachment,
              pantheonBarrier,
            ],
            {
              mode: "pantheon",
              players: [setup("p1"), setup("p2"), setup("p3")],
              firstPlayerId: actor,
              randomSeed: 87,
            },
            { validateDeckConstruction: false, skipPregameForTests: true },
          );
          const restore = () => {
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
              ),
            );
          };
          advanceToMain(game, actor);
          game.player(actor).activateAbility(champion, "ovation-setup-a1");
          passEffectsStack(game);
          game.player(actor).activate(ovationGuide, {
            reservePayment: game
              .player(actor)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 3)
              .map((c) => ({ kind: "card", cardId: c.objectId })),
          });
          passEffectsStack(game);
          expect(game.state.decision?.kind).toBe("announce-triggered-ability");
          const before = game.state;
          expect(() =>
            answerDecision(game, "announce-triggered-ability", {
              targets: { "target-opponent": [actor] },
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
          answerDecision(game, "announce-triggered-ability", {
            targets: { "target-opponent": [target] },
          });
          restore();
          passEffectsStack(game);
          expect(game.state.decision).toMatchObject({
            kind: "resolve-optional-effect",
            playerId: target,
          });
          const hands = Object.fromEntries(
            game.state.turnOrder.map((id) => [id, game.player(id).zone("hand").length]),
          );
          const memories = Object.fromEntries(
            game.state.turnOrder.map((id) => [id, game.player(id).zone("memory").length]),
          );
          const optional = game.state.decision;
          if (optional?.kind !== "resolve-optional-effect")
            throw new Error("Expected optional decision");
          const unchanged = game.state;
          expect(
            game.tryExecute(game.player(actor).id, {
              move: "answer-decision",
              decisionId: optional.id,
              stateVersion: optional.stateVersion,
              answer: true,
            }).ok,
          ).toBe(false);
          expect(game.state).toEqual(unchanged);
          answerDecision(game, "resolve-optional-effect", choice !== "decline");
          passEffectsStack(game);
          if (choice === "accept") {
            expect(game.state.decision).toMatchObject({
              kind: "resolve-effect-choice",
              playerId: target,
            });
            answerDecision(game, "resolve-effect-choice", [
              game.player(target).card(next, { zone: "material-deck" }).objectId,
            ]);
            passEffectsStack(game);
            expect(game.state.decision).toMatchObject({
              kind: "announce-effect-materialization",
              playerId: target,
            });
            expect(game.player(actor).zone("hand")).toHaveLength(hands[actor]!);
            expect(game.state.players[game.player(actor).id]!.states["crowds-favor"] ?? false).toBe(
              false,
            );
            restore();
            const declaration = game.state.decision;
            if (declaration?.kind !== "announce-effect-materialization")
              throw new Error("Expected materialization");
            const beforePayment = game.state;
            expect(
              game.tryExecute(game.player(actor).id, {
                move: "answer-decision",
                decisionId: declaration.id,
                stateVersion: declaration.stateVersion,
                answer: {},
              }).ok,
            ).toBe(false);
            expect(game.state).toEqual(beforePayment);
            answerDecision(game, "announce-effect-materialization", {});
            passEffectsStack(game);
          }
          expect(game.state.decision).toBeNull();
          expect(game.state.stack).toHaveLength(0);
          for (const id of game.state.turnOrder) {
            expect(game.player(id).zone("hand").length).toBe(
              hands[id]! + (id === actor && choice === "accept" ? 1 : 0),
            );
            expect(game.player(id).zone("memory").length).toBe(
              memories[id]! - (id === target && choice === "accept" ? 1 : 0),
            );
            expect(game.state.players[id]!.states["crowds-favor"] ?? false).toBe(
              id === actor && choice === "accept",
            );
            const hero = game.state.objects[game.player(id).card(champion).objectId]!;
            expect(hero.activeDefinitionId ?? hero.definitionId).toBe(
              id === target && choice === "accept" ? next.canonicalId : champion.canonicalId,
            );
          }
        });
});
