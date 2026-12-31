import { grandArchiveObjectId } from "../../game/identity.ts";
import type { GrandArchiveCollection } from "@tcg/grand-archive-types";
import {
  ominousShadow,
  cleanCut,
  spiritOfWater,
  transcendentalRite,
  tristanAscendantShadow,
} from "@tcg/grand-archive-cards";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { describe, expect, it } from "vitest";
import { resolveGrandArchiveCollection } from "../../procedures/effects/evaluation.ts";
import { GrandArchiveTestEngine } from "../../testing/test-engine.ts";
import { grandArchiveObjectActiveAbilities } from "../abilities/intrinsic-keywords.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../../snapshot/snapshot.ts";

// Isolate ownership from payment size; real 2,025-reserve payment has card-package regressions.
const fixtureItem: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
  canonicalId: "tristan-owner-fixture",
  slug: "tristan-owner-fixture",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "tristan-owner-fixture:face:default",
      catalogId: "tristan-owner-fixture",
      name: "Ownership fixture",
      cost: { kind: "none" },
      typeLine: { types: ["ITEM"], classes: ["MAGE"], subtypes: [], supertypes: [] },
      elements: ["NORM"],
      stats: {},
      rulesText: "Test discount and transfer attacks between intents.",
      abilities: [
        {
          id: "tristan-owner-fixture-a1",
          kind: "static",
          staticKind: "effects",
          text: "Test discount.",
          effects: [
            {
              kind: "rule-modification",
              mode: "modify-cost",
              action: "activate",
              activationKind: "ability",
              actor: "controller",
              subject: { kind: "champion", player: "controller" },
              costKind: "reserve",
              costOperation: "subtract",
              amount: 2025,
              duration: { kind: "while-source-in-functional-zone" },
            },
          ],
        },
        {
          id: "tristan-owner-fixture-a2",
          kind: "activated",
          activation: "ability",
          text: "Transfer attacks.",
          cost: { kind: "pay-reserve", amount: 0 },
          effect: {
            kind: "sequence",
            effects: [
              {
                kind: "move",
                subject: {
                  kind: "each",
                  collection: {
                    zones: ["hand"],
                    player: "controller",
                    filter: { kind: "type", oneOf: ["ATTACK"] },
                  },
                },
                destination: { zone: "intent", host: { kind: "champion", player: "opponent" } },
              },
              {
                kind: "move",
                subject: {
                  kind: "each",
                  collection: {
                    zones: ["hand"],
                    player: "opponent",
                    filter: { kind: "type", oneOf: ["ATTACK"] },
                  },
                },
                destination: { zone: "intent", host: { kind: "champion", player: "controller" } },
              },
            ],
          },
        },
      ],
    },
  },
};

function settle(game: GrandArchiveTestEngine) {
  for (let i = 0; i < 20 && game.state.stack.length && !game.state.decision; i++) {
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
    game.player(wait.playerId).pass();
  }
}

describe("Tristan's permanent grant follows card ownership", () => {
  for (const actor of ["p1", "p2"])
    for (const transferFirst of [false, true])
      it(`${actor}: transfer before grant=${transferFirst}`, () => {
        const other = actor === "p1" ? "p2" : "p1";
        let game = GrandArchiveTestEngine.startFixture({
          definitions: [ominousShadow],
          playerOne: {
            id: actor,
            champion: spiritOfWater,
            lineage: [tristanAscendantShadow],
            zones: { field: [fixtureItem, transcendentalRite], hand: [cleanCut] },
          },
          playerTwo: { id: other, champion: spiritOfWater, zones: { hand: [cleanCut] } },
        });
        const own = game.player(actor).card(cleanCut).objectId;
        const foreign = game.player(other).card(cleanCut).objectId;
        const transfer = () => {
          game.player(actor).activateAbility(fixtureItem, "tristan-owner-fixture-a2");
          settle(game);
        };
        if (transferFirst) transfer();
        game.player(actor).activateAbility(transcendentalRite, "tAiiMGZJXp-a2");
        settle(game);
        game
          .player(actor)
          .activateAbility(
            game.player(actor).card(spiritOfWater, { zone: "field" }),
            "sSIDPfkmkw-a2",
          );
        settle(game);
        const decision = game.state.decision;
        if (decision?.kind !== "resolve-effect-choice") throw new Error("Expected summon count");
        game.player(decision.playerId).execute({
          move: "answer-decision",
          decisionId: decision.id,
          stateVersion: decision.stateVersion,
          answer: 0,
        });
        settle(game);
        if (!transferFirst) transfer();
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
          ),
        );
        expect(game.state.objects[own]).toMatchObject({
          ownerId: actor,
          controllerId: other,
          zone: "intent",
        });
        expect(game.state.objects[foreign]).toMatchObject({
          ownerId: other,
          controllerId: actor,
          zone: "intent",
        });
        const hasGrant = (id: typeof own) =>
          grandArchiveObjectActiveAbilities(game.program, game.state, game.state.objects[id]!).some(
            (ability) => ability.id === "granted-cgbfm2-a1",
          );
        const context = {
          program: game.program,
          state: game.state,
          controllerId: game.player(actor).id,
          bindings: {},
        };
        expect(
          resolveGrandArchiveCollection({ zones: ["intent"], owner: "controller" }, context).map(
            (object) => object.id,
          ),
        ).toEqual([own]);
        expect(
          resolveGrandArchiveCollection({ zones: ["intent"], player: "controller" }, context).map(
            (object) => object.id,
          ),
        ).toEqual([foreign]);
        expect(
          resolveGrandArchiveCollection(
            { zones: ["intent"], owner: "controller", player: "controller" },
            context,
          ),
        ).toEqual([]);
        const collections: readonly GrandArchiveCollection[] = [
          { zones: ["intent"], owner: "controller" },
          { zones: ["intent"], player: "controller" },
          { zones: ["intent"], owner: "controller", player: "controller" },
          {
            zones: ["inner-lineage"],
            host: { kind: "champion", player: "controller" },
            relationship: "lineage-of",
          },
          { binding: "attacks" },
        ];
        const membershipContext = { ...context, bindings: { attacks: [own, foreign, own] } };
        for (const collection of collections) {
          const all = resolveGrandArchiveCollection(collection, membershipContext);
          for (const id of [
            own,
            foreign,
            ...all.map((object) => object.id),
            grandArchiveObjectId("absent"),
          ]) {
            expect(resolveGrandArchiveCollection(collection, membershipContext, id)).toEqual(
              all.filter((object) => object.id === id),
            );
          }
        }
        expect(hasGrant(own)).toBe(true);
        expect(hasGrant(foreign)).toBe(false);
      });
});
