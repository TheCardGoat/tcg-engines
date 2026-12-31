import { describe } from "vitest";

import { lineageTestChampion, proveChampionLineage } from "../../../testing/champion-lineage.ts";
import { lorraineAscendantWings } from "./lorraine-ascendant-wings.ts";

/** @covers 81gvGHkuVb-a1 */
describe("Lorraine, Ascendant Wings — Lineage restriction", () => {
  proveChampionLineage({
    card: lorraineAscendantWings,
    lineageName: "Lorraine",
    level: 4,
    memoryCost: 4,
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { transcendentalRite } from "../../P26/items/transcendental-rite.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";

/** @covers 81gvGHkuVb-a2 */
// Real payment plus permanent combat and dynamic control behavior below.
describe("Lorraine, Ascendant Wings — Ascendant gate and reserve payment", () => {
  for (const actor of ["p1", "p2"])
    for (const amount of [0, 2])
      it(`${actor}: pays 2024 reserve and chooses ${amount} Swords`, () => {
        const other = actor === "p1" ? "p2" : "p1";
        let game = GrandArchiveTestEngine.startFixture({
          definitions: [trainingSword],
          playerOne: {
            id: actor,
            champion: lineageTestChampion("Lorraine", 0),
            lineage: [lorraineAscendantWings],
            zones: {
              field: [transcendentalRite],
              hand: Array.from({ length: 2024 }, () => woodlandSquirrels),
              "main-deck": [woodlandSquirrels],
            },
          },
          playerTwo: {
            id: other,
            champion: lineageTestChampion("Lorraine", 0),
            lineage: [lorraineAscendantWings],
            zones: { "main-deck": [woodlandSquirrels] },
          },
        });
        const reservePayment = game
          .player(actor)
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, 2024)
          .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
        const beforeGate = game.state;
        expect(() =>
          game
            .player(actor)
            .activateAbility(
              game.player(actor).card(lineageTestChampion("Lorraine", 0), { zone: "field" }),
              "81gvGHkuVb-a2",
              { reservePayment },
            ),
        ).toThrow();
        expect(game.state).toEqual(beforeGate);
        game.player(actor).activateAbility(transcendentalRite, "tAiiMGZJXp-a2");
        passEffectsStack(game);
        const beforePayment = game.state;
        expect(() =>
          game
            .player(actor)
            .activateAbility(
              game.player(actor).card(lineageTestChampion("Lorraine", 0), { zone: "field" }),
              "81gvGHkuVb-a2",
              { reservePayment: reservePayment.slice(1) },
            ),
        ).toThrow();
        expect(game.state).toEqual(beforePayment);
        game
          .player(actor)
          .activateAbility(
            game.player(actor).card(lineageTestChampion("Lorraine", 0), { zone: "field" }),
            "81gvGHkuVb-a2",
            { reservePayment },
          );
        expect(game.player(actor).zone("hand")).toHaveLength(0);
        expect(game.player(actor).zone("memory")).toHaveLength(2024);
        passEffectsStack(game);
        expect(game.state.decision?.kind).toBe("resolve-effect-choice");
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
          ),
        );
        for (const invalid of [[woodlandSquirrels.canonicalId], ["missing-catalog-id"]]) {
          const before = game.state;
          expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
          expect(game.state).toEqual(before);
        }
        answerDecision(
          game,
          "resolve-effect-choice",
          Array.from({ length: amount }, () => trainingSword.canonicalId),
        );
        passEffectsStack(game);
        expect(game.player(actor).cards(trainingSword, { zone: "field" })).toHaveLength(amount);
        expect(game.player(other).cards(trainingSword, { zone: "field" })).toHaveLength(0);
      }, 60_000);
});

import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
const combatDiscount: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
  canonicalId: "lorraine-combat-discount",
  slug: "lorraine-combat-discount",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "lorraine-combat-discount:face:default",
      catalogId: "lorraine-combat-discount",
      name: "Chain test ability discount",
      cost: { kind: "none" },
      typeLine: { supertypes: [], types: ["ITEM"], classes: ["MAGE"], subtypes: ["SWORD"] },
      elements: ["NORM"],
      stats: { power: 1 },
      rulesText: "Test fixture: champion abilities cost 2024 less.",
      abilities: [
        {
          id: "lorraine-combat-a2",
          kind: "activated",
          activation: "ability",
          text: "Test: put hand Swords into play and acquire opposing weapons.",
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
                    filter: { kind: "subtype", oneOf: ["SWORD"] },
                  },
                },
                destination: { zone: "field" },
              },
              {
                kind: "change-control",
                subject: {
                  kind: "each",
                  collection: {
                    zones: ["field"],
                    player: "opponent",
                    filter: { kind: "type", oneOf: ["WEAPON"] },
                  },
                },
                controller: "controller",
              },
            ],
          },
        },
        {
          id: "lorraine-combat-a3",
          kind: "activated",
          activation: "ability",
          text: "Test: give controlled weapons to the opponent.",
          cost: { kind: "pay-reserve", amount: 0 },
          effect: {
            kind: "change-control",
            subject: {
              kind: "each",
              collection: {
                zones: ["field"],
                player: "controller",
                filter: { kind: "type", oneOf: ["WEAPON"] },
              },
            },
            controller: "opponent",
          },
        },

        {
          id: "lorraine-combat-discount-a1",
          kind: "static",
          staticKind: "effects",
          text: "Test discount.",
          effects: [
            {
              kind: "rule-modification",
              mode: "modify-cost",
              action: "activate",
              activationKind: "ability",
              subject: { kind: "champion", player: "controller" },
              actor: "controller",
              costKind: "reserve",
              costOperation: "subtract",
              amount: 2024,
              duration: { kind: "while-source-in-functional-zone" },
            },
          ],
        },
      ],
    },
  },
};

// Synthetic non-Sword weapon and Sword item distinguish both printed filters.
const otherWeapon: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
  ...trainingSword,
  canonicalId: "lorraine-test-axe",
  slug: "lorraine-test-axe",
  layout: {
    kind: "single-faced",
    face: {
      id: "lorraine-test-axe:face:default",
      catalogId: "lorraine-test-axe",
      name: "Test axe",
      cost: { kind: "memory", amount: 0 },
      typeLine: {
        supertypes: ["REGALIA"],
        types: ["WEAPON"],
        classes: ["WARRIOR"],
        subtypes: ["AXE"],
      },
      elements: ["NORM"],
      stats: { power: 1, durability: 2 },
      rulesText: "",
      abilities: [],
    },
  },
};

// Full reserve payments are covered above; the discount isolates combat behavior.
describe("Lorraine — permanent Sword attack permission", () => {
  for (const actor of ["p1", "p2"])
    for (const laterTurn of [false, true])
      for (const generated of [false, true])
        it(`${actor}: generated=${generated}, laterTurn=${laterTurn}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          let game = GrandArchiveTestEngine.startFixture({
            definitions: [trainingSword],
            playerOne: {
              id: actor,
              champion: lineageTestChampion("Lorraine", 0),
              lineage: [lorraineAscendantWings],
              zones: {
                field: [
                  transcendentalRite,
                  combatDiscount,
                  otherWeapon,
                  ...(generated ? [] : [trainingSword]),
                ],
                "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
              },
            },
            playerTwo: {
              id: other,
              champion: lineageTestChampion("Lorraine", 0),
              lineage: [lorraineAscendantWings],
              zones: {
                field: [trainingSword],
                "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
              },
            },
          });
          const foe = game
            .player(other)
            .card(lineageTestChampion("Lorraine", 0), { zone: "field" }).objectId;
          if (!generated) {
            const before = game.state;
            expect(() =>
              game.player(actor).execute({
                move: "declare-attack",
                attackerId: game.player(actor).card(trainingSword).objectId,
                targetIds: [foe],
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
          }
          game.player(actor).activateAbility(transcendentalRite, "tAiiMGZJXp-a2");
          passEffectsStack(game);
          game
            .player(actor)
            .activateAbility(
              game.player(actor).card(lineageTestChampion("Lorraine", 0), { zone: "field" }),
              "81gvGHkuVb-a2",
            );
          passEffectsStack(game);
          answerDecision(
            game,
            "resolve-effect-choice",
            generated ? [trainingSword.canonicalId] : [],
          );
          passEffectsStack(game);
          if (laterTurn) advanceToMain(game, actor, game.state.turn.number);
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
            ),
          );
          for (const forbidden of [otherWeapon, combatDiscount]) {
            const before = game.state;
            expect(() =>
              game.player(actor).execute({
                move: "declare-attack",
                attackerId: game.player(actor).card(forbidden).objectId,
                targetIds: [foe],
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
          }
          const sword = game.player(actor).card(trainingSword, { zone: "field" }).objectId;
          game
            .player(actor)
            .execute({ move: "declare-attack", attackerId: sword, targetIds: [foe] });
          expect(game.state.combat?.attackerId).toBe(sword);
          expect(game.state.objects[sword]!.states.has("rested")).toBe(true);
          game.resolveCombatWithoutRetaliation();
          expect(game.markedDamage(foe)).toBe(1);
          expect(game.state.objects[sword]!.zone).toBe("field");
        });
});

describe("Lorraine — dynamic controller scope", () => {
  for (const actor of ["p1", "p2"])
    it(`${actor}: includes later arrivals and follows control, not ownership`, () => {
      const other = actor === "p1" ? "p2" : "p1";
      let game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          id: actor,
          champion: lineageTestChampion("Lorraine", 0),
          lineage: [lorraineAscendantWings],
          zones: {
            field: [transcendentalRite, combatDiscount],
            hand: [trainingSword],
            "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
          },
        },
        playerTwo: {
          id: other,
          champion: lineageTestChampion("Lorraine", 0),
          lineage: [lorraineAscendantWings],
          zones: {
            field: [trainingSword],
            "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
          },
        },
      });
      const ownSword = game.player(actor).card(trainingSword).objectId;
      const foreignSword = game.player(other).card(trainingSword).objectId;
      const hero = game
        .player(actor)
        .card(lineageTestChampion("Lorraine", 0), { zone: "field" }).objectId;
      const foe = game
        .player(other)
        .card(lineageTestChampion("Lorraine", 0), { zone: "field" }).objectId;
      game.player(actor).activateAbility(transcendentalRite, "tAiiMGZJXp-a2");
      passEffectsStack(game);
      game
        .player(actor)
        .activateAbility(
          game.player(actor).card(lineageTestChampion("Lorraine", 0), { zone: "field" }),
          "81gvGHkuVb-a2",
        );
      passEffectsStack(game);
      answerDecision(game, "resolve-effect-choice", []);
      passEffectsStack(game);
      game.player(actor).activateAbility(combatDiscount, "lorraine-combat-a2");
      passEffectsStack(game);
      game = GrandArchiveTestEngine.fromState(
        game.program,
        restoreGrandArchiveMatchSnapshot(
          game.program,
          JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
        ),
      );
      for (const sword of [ownSword, foreignSword]) {
        expect(game.state.objects[sword]!.controllerId).toBe(game.player(actor).id);
        game.player(actor).execute({ move: "declare-attack", attackerId: sword, targetIds: [foe] });
        game.resolveCombatWithoutRetaliation();
      }
      expect(game.markedDamage(foe)).toBe(2);
      expect(game.state.objects[foreignSword]!.ownerId).toBe(game.player(other).id);
      game.player(actor).activateAbility(combatDiscount, "lorraine-combat-a3");
      passEffectsStack(game);
      advanceToMain(game, other, game.state.turn.number);
      for (const sword of [ownSword, foreignSword]) {
        expect(game.state.objects[sword]!.controllerId).toBe(game.player(other).id);
        expect(game.state.objects[sword]!.states.has("rested")).toBe(false);
        const before = game.state;
        expect(() =>
          game
            .player(other)
            .execute({ move: "declare-attack", attackerId: sword, targetIds: [hero] }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
    });
});
