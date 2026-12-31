import { describe } from "vitest";

import { lineageTestChampion, proveChampionLineage } from "../../../testing/champion-lineage.ts";
import { tristanAscendantShadow } from "./tristan-ascendant-shadow.ts";

/** @covers sSIDPfkmkw-a1 */
describe("Tristan, Ascendant Shadow — Lineage restriction", () => {
  proveChampionLineage({
    card: tristanAscendantShadow,
    lineageName: "Tristan",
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
import {
  advanceToMain,
  advanceCombatToTrigger,
  declareResolvedAttack,
  answerDecision,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { transcendentalRite } from "../items/transcendental-rite.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { cleanCut } from "../../DOA/attacks/clean-cut.ts";
import { ominousShadow } from "../../EVP/tokens/ominous-shadow.ts";

/** @covers sSIDPfkmkw-a2 */
// Payment and chain behavior below; cross-control ownership has an engine regression.
describe("Tristan, Ascendant Shadow — Ascendant gate and reserve payment", () => {
  for (const actor of ["p1", "p2"])
    for (const amount of [0, 2])
      it(`${actor}: pays 2025 reserve and chooses ${amount} shadows`, () => {
        const other = actor === "p1" ? "p2" : "p1";
        let game = GrandArchiveTestEngine.startFixture({
          definitions: [ominousShadow],
          playerOne: {
            id: actor,
            champion: lineageTestChampion("Tristan", 0),
            lineage: [tristanAscendantShadow],
            zones: {
              field: [transcendentalRite],
              hand: Array.from({ length: 2025 }, () => woodlandSquirrels),
              "main-deck": [woodlandSquirrels],
            },
          },
          playerTwo: {
            id: other,
            champion: lineageTestChampion("Tristan", 0),
            lineage: [tristanAscendantShadow],
            zones: { "main-deck": [woodlandSquirrels] },
          },
        });
        const reservePayment = game
          .player(actor)
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, 2025)
          .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
        const beforeGate = game.state;
        expect(() =>
          game
            .player(actor)
            .activateAbility(
              game.player(actor).card(lineageTestChampion("Tristan", 0), { zone: "field" }),
              "sSIDPfkmkw-a2",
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
              game.player(actor).card(lineageTestChampion("Tristan", 0), { zone: "field" }),
              "sSIDPfkmkw-a2",
              { reservePayment: reservePayment.slice(1) },
            ),
        ).toThrow();
        expect(game.state).toEqual(beforePayment);
        game
          .player(actor)
          .activateAbility(
            game.player(actor).card(lineageTestChampion("Tristan", 0), { zone: "field" }),
            "sSIDPfkmkw-a2",
            { reservePayment },
          );
        expect(game.player(actor).zone("hand")).toHaveLength(0);
        expect(game.player(actor).zone("memory")).toHaveLength(2025);
        passEffectsStack(game);
        expect(game.state.decision?.kind).toBe("resolve-effect-choice");
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
          ),
        );
        for (const invalid of [-1, 0.5]) {
          const before = game.state;
          expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
          expect(game.state).toEqual(before);
        }
        answerDecision(game, "resolve-effect-choice", amount);
        passEffectsStack(game);
        expect(game.player(actor).cards(ominousShadow, { zone: "field" })).toHaveLength(amount);
        expect(game.player(other).cards(ominousShadow, { zone: "field" })).toHaveLength(0);
      }, 60_000);
});

import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
const chainDiscount: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
  canonicalId: "tristan-chain-discount",
  slug: "tristan-chain-discount",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "tristan-chain-discount:face:default",
      catalogId: "tristan-chain-discount",
      name: "Chain test ability discount",
      cost: { kind: "none" },
      typeLine: { supertypes: [], types: ["ITEM"], classes: ["MAGE"], subtypes: [] },
      elements: ["NORM"],
      stats: {},
      rulesText: "Test fixture: champion abilities cost 2025 less.",
      abilities: [
        {
          id: "tristan-chain-discount-a1",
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
              amount: 2025,
              duration: { kind: "while-source-in-functional-zone" },
            },
          ],
        },
      ],
    },
  },
};
// Real payment is verified separately above; this fixture isolates the granted combat behavior.
describe("Tristan — permanent attack chain", () => {
  for (const actor of ["p1", "p2"])
    for (const laterTurn of [false, true])
      it(`${actor}: chains through two shadows, laterTurn=${laterTurn}`, () => {
        const other = actor === "p1" ? "p2" : "p1";
        let game = GrandArchiveTestEngine.startFixture({
          definitions: [ominousShadow],
          playerOne: {
            id: actor,
            champion: lineageTestChampion("Tristan", 0),
            lineage: [tristanAscendantShadow],
            zones: {
              field: [transcendentalRite, chainDiscount],
              hand: [cleanCut, woodlandSquirrels, woodlandSquirrels],
              "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
            },
          },
          playerTwo: {
            id: other,
            champion: lineageTestChampion("Tristan", 0),
            lineage: [tristanAscendantShadow],
            zones: { "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels) },
          },
        });
        game.player(actor).activateAbility(transcendentalRite, "tAiiMGZJXp-a2");
        passEffectsStack(game);
        game
          .player(actor)
          .activateAbility(
            game.player(actor).card(lineageTestChampion("Tristan", 0), { zone: "field" }),
            "sSIDPfkmkw-a2",
          );
        passEffectsStack(game);
        answerDecision(game, "resolve-effect-choice", 2);
        passEffectsStack(game);
        if (laterTurn) advanceToMain(game, actor, game.state.turn.number);

        const hero = game
          .player(actor)
          .card(lineageTestChampion("Tristan", 0), { zone: "field" }).objectId;
        const foe = game
          .player(other)
          .card(lineageTestChampion("Tristan", 0), { zone: "field" }).objectId;
        const attack = game.player(actor).card(cleanCut).objectId;
        const shadows = game
          .player(actor)
          .cards(ominousShadow, { zone: "field" })
          .map((ref) => ref.objectId);
        game.player(actor).activate(cleanCut, {
          attackAttackerId: hero,
          reservePayment: game
            .player(actor)
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, 2)
            .map((ref) => ({ kind: "card", cardId: ref.objectId })),
        });
        passEffectsStack(game);
        declareResolvedAttack(game, hero, foe, "Tristan attacks with Clean Cut");
        for (const [index, shadow] of shadows.entries()) {
          advanceCombatToTrigger(game, "granted-cgbfm2-a1");
          passEffectsStack(game);
          expect(game.markedDamage(foe)).toBe(index === 0 ? 2 : 5);
          expect(game.state.decision?.kind).toBe("resolve-optional-effect");
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
            ),
          );
          answerDecision(game, "resolve-optional-effect", true);
          const before = game.state;
          expect(() => answerDecision(game, "resolve-effect-choice", [hero])).toThrow();
          expect(game.state).toEqual(before);
          answerDecision(game, "resolve-effect-choice", [shadow]);
          answerDecision(game, "announce-effect-attack", { targetIds: [foe] });
          expect(game.state.objects[shadow]!.states.has("rested")).toBe(true);
          expect(game.state.objects[attack]).toMatchObject({ zone: "intent", hostId: shadow });
          expect(game.state.combat?.attackerId).toBe(shadow);
          expect(game.state.combat?.intentIds).toContain(attack);
        }
        advanceCombatToTrigger(game, "granted-cgbfm2-a1");
        passEffectsStack(game);
        expect(game.markedDamage(foe)).toBe(8);
        answerDecision(game, "resolve-optional-effect", false);
        game.resolveCombatWithoutRetaliation();
        expect(game.state.objects[attack]!.zone).toBe("graveyard");
      });
});
