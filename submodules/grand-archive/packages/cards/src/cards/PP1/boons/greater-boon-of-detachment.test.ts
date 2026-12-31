import { describe } from "vitest";
import { greaterBoonOfDetachment } from "./greater-boon-of-detachment.ts";
import { proveLevelLockedBoon } from "../../../testing/level-locked-boon.ts";
/** @covers MzGWQK0E2o-a1 */
describe("greater-boon-of-detachment class and base-level locks", () => {
  proveLevelLockedBoon({
    card: greaterBoonOfDetachment,
    threshold: 2,
    classLocked: true,
    chooseNone: true,
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  deriveGrandArchiveNumericProperty,
  type GrandArchivePantheonPlayerSetup,
} from "@tcg/grand-archive-engine/runtime";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { requireSingleFace } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { intricateLongbow } from "../../AMB/weapons/intricate-longbow.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { lesserBoonOfDistance } from "./lesser-boon-of-distance.ts";
import { pantheonBarrier } from "../tokens/pantheon-barrier.ts";

// Synthetic champions supply setup actions; the real boon is bestowed and activated normally.
function detachmentChampion(
  level: number,
): GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> {
  const base = lineageTestChampion("Detachment test", level);
  const face = requireSingleFace(base);
  return {
    ...base,
    layout: {
      kind: "single-faced",
      face: {
        ...face,
        cost: { kind: "memory", amount: 0 },
        typeLine: { ...face.typeLine, classes: ["RANGER"], subtypes: ["RANGER"] },
        abilities: [
          {
            id: "detachment-setup-a1",
            kind: "activated",
            activation: "ability",
            text: "Test weapons.",
            cost: { kind: "pay-reserve", amount: 0 },
            effect: {
              kind: "sequence",
              effects: [
                {
                  kind: "generate",
                  card: intricateLongbow.canonicalId,
                  player: "controller",
                  destination: { zone: "field" },
                },
                {
                  kind: "generate",
                  card: trainingSword.canonicalId,
                  player: "controller",
                  destination: { zone: "field" },
                },
              ],
            },
          },
          {
            id: "detachment-setup-a2",
            kind: "activated",
            activation: "ability",
            text: "Test distant.",
            cost: { kind: "pay-reserve", amount: 0 },
            effect: {
              kind: "set-object-state",
              subject: { kind: "source" },
              state: "distant",
              value: true,
            },
          },
          {
            id: "detachment-setup-a3",
            kind: "activated",
            activation: "ability",
            text: "Test nearby.",
            cost: { kind: "pay-reserve", amount: 0 },
            effect: {
              kind: "set-object-state",
              subject: { kind: "source" },
              state: "distant",
              value: false,
            },
          },
        ],
      },
    },
  };
}

/** @covers MzGWQK0E2o-a3 */
describe("Greater Boon of Detachment — distant weapon power", () => {
  const ids = ["player-one", "player-two", "player-three"];
  for (const actor of ids)
    for (const owner of ids)
      it(`${actor}: buffs ${owner}'s Ranger weapon once per own turn`, () => {
        const champions = [0, 1, 2].map(detachmentChampion);
        const champion = champions[0]!;
        const player = (id: string): GrandArchivePantheonPlayerSetup => ({
          id,
          name: id,
          startingChampionDefinitionId: champion.canonicalId,
          mainDeck: [{ definitionId: woodlandSquirrels.canonicalId, count: 40 }],
          materialDeck: champions.map((card) => ({ definitionId: card.canonicalId, count: 1 })),
          pantheon: {
            lesserBoonDefinitionId: lesserBoonOfDistance.canonicalId,
            greaterBoonDefinitionId: greaterBoonOfDetachment.canonicalId,
            barrierDefinitionId: pantheonBarrier.canonicalId,
          },
        });
        let game = GrandArchiveTestEngine.start(
          [
            ...champions,
            woodlandSquirrels,
            intricateLongbow,
            trainingSword,
            lesserBoonOfDistance,
            greaterBoonOfDetachment,
            pantheonBarrier,
          ],
          {
            mode: "pantheon",
            randomSeed: 43,
            firstPlayerId: actor,
            players: [player("player-one"), player("player-two"), player("player-three")],
          },
          { validateDeckConstruction: false, skipPregameForTests: true },
        );
        advanceToMain(game, owner);
        game.player(owner).activateAbility(champion, "detachment-setup-a1");
        passEffectsStack(game);
        for (const next of champions.slice(1)) {
          for (let step = 0; step < 128; step++) {
            const wait = game.waitState();
            if (wait.kind === "materialization-choice" && wait.playerId === actor) break;
            if (wait.kind === "materialization-choice")
              game.player(wait.playerId).execute({ move: "skip-materialization" });
            else if (wait.kind === "opportunity") game.player(wait.playerId).pass();
            else throw new Error(`Unexpected ${wait.kind}`);
          }
          game.player(actor).materialize(next);
          passEffectsStack(game);
          advanceToMain(game, actor);
        }
        for (let turn = 0; game.player(actor).zone("hand").length < 7 && turn < 10; turn++)
          advanceToMain(game, actor, game.state.turn.number);
        expect(game.player(actor).zone("hand").length).toBeGreaterThanOrEqual(7);
        const hero = game.player(actor).card(champion, { zone: "field" });
        const boon = game.player(actor).card(greaterBoonOfDetachment, { zone: "pantheon" });
        const bow = game.player(owner).card(intricateLongbow).objectId;
        const sword = game.player(owner).card(trainingSword).objectId;
        const power = () =>
          deriveGrandArchiveNumericProperty(game.state.objects[bow]!, "power", {
            program: game.program,
            state: game.state,
            controllerId: game.player(actor).id,
            bindings: {},
          });
        const basePower = power();
        if (basePower === undefined) throw new Error("Weapon power is missing");
        const activate = (targets = [bow], count = 3) =>
          game.player(actor).activateAbility(boon, "MzGWQK0E2o-a3", {
            targets: { "target-ranger-weapon": targets },
            reservePayment: game
              .player(actor)
              .zone("hand")
              .slice(0, count)
              .map((ref) => ({ kind: "card", cardId: ref.objectId })),
          });
        game.player(actor).activateAbility(hero, "detachment-setup-a2");
        passEffectsStack(game);
        const hidden = game.state;
        expect(() => activate()).toThrow();
        expect(game.state).toEqual(hidden);
        game.player(actor).execute({ move: "bestow-boon", cardId: boon.objectId });
        passEffectsStack(game);
        game.player(actor).activateAbility(hero, "detachment-setup-a3");
        passEffectsStack(game);
        const nearby = game.state;
        expect(() => activate()).toThrow();
        expect(game.state).toEqual(nearby);
        for (let use = 0; use < 2; use++) {
          if (use) advanceToMain(game, actor, game.state.turn.number);
          game.player(actor).activateAbility(hero, "detachment-setup-a2");
          passEffectsStack(game);
          const before = game.state;
          for (const target of [[], [bow, bow], [sword], [hero.objectId], [boon.objectId]]) {
            expect(() => activate(target)).toThrow();
            expect(game.state).toEqual(before);
          }
          expect(() => activate([bow], 2)).toThrow();
          expect(game.state).toEqual(before);
          const memory = game.player(actor).zone("memory").length;
          activate();
          expect(game.player(actor).zone("memory")).toHaveLength(memory + 3);
          expect(power()).toBe(basePower);
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
            ),
          );
          passEffectsStack(game);
          expect(power()).toBe(basePower + 3);
          expect(game.player(actor).zone("hand").length).toBeGreaterThanOrEqual(3);
          const used = game.state;
          expect(() => activate()).toThrow();
          expect(game.state).toEqual(used);
          const opponent = ids.find((id) => id !== actor)!;
          advanceToMain(game, opponent);
          expect(power()).toBe(basePower);
          while (game.waitState().kind === "opportunity") {
            const wait = game.waitState();
            if (wait.kind !== "opportunity" || wait.playerId === actor) break;
            game.player(wait.playerId).pass();
          }
          game.player(actor).activateAbility(hero, "detachment-setup-a2");
          passEffectsStack(game);
          for (let step = 0; step < 3; step++) {
            const wait = game.waitState();
            if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
            if (wait.playerId === actor) break;
            game.player(wait.playerId).pass();
          }
          expect(game.waitState()).toMatchObject({ kind: "opportunity", playerId: actor });
          expect(game.state.turn.playerId).not.toBe(actor);
          expect(game.state.objects[hero.objectId]!.states.has("distant")).toBe(true);
          expect(game.player(actor).zone("hand").length).toBeGreaterThanOrEqual(3);
          const wrongTurn = game.state;
          expect(() => activate()).toThrow();
          expect(game.state).toEqual(wrongTurn);
        }
      });
});

const nonRangerBow: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
  canonicalId: "detachment-test-bow",
  slug: "detachment-test-bow",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "detachment-test-bow:face:default",
      catalogId: "detachment-test-bow",
      name: "Test non-Ranger Bow",
      cost: { kind: "memory", amount: 0 },
      elements: ["NORM"],
      typeLine: {
        types: ["WEAPON"],
        classes: ["WARRIOR"],
        subtypes: ["WARRIOR", "BOW"],
        supertypes: ["REGALIA"],
      },
      stats: { power: 1, durability: 4 },
      rulesText: "Bow",
      abilities: [
        {
          id: "detachment-test-bow-a1",
          kind: "static",
          staticKind: "intrinsic",
          text: "Bow",
          keyword: { name: "bow" },
        },
      ],
    },
  },
};
function attackChampion(level: number): GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> {
  const base = detachmentChampion(level);
  const face = requireSingleFace(base);
  return {
    ...base,
    layout: {
      kind: "single-faced",
      face: {
        ...face,
        abilities: [
          ...face.abilities,
          {
            id: "detachment-setup-a4",
            kind: "activated",
            activation: "ability",
            text: "Test non-Ranger Bow.",
            cost: { kind: "pay-reserve", amount: 0 },
            effect: {
              kind: "generate",
              card: nonRangerBow.canonicalId,
              player: "controller",
              destination: { zone: "field" },
            },
          },
          {
            id: "detachment-setup-a5",
            kind: "activated",
            activation: "ability",
            text: "Test hide boon.",
            cost: { kind: "pay-reserve", amount: 0 },
            effect: {
              kind: "set-card-facing",
              subject: {
                kind: "each",
                collection: {
                  zones: ["pantheon"],
                  player: "controller",
                  filter: { kind: "type", oneOf: ["GREATER BOON"] },
                },
              },
              facing: "face-down",
            },
          },
        ],
      },
    },
  };
}

/** @covers MzGWQK0E2o-a2 */
describe("Greater Boon of Detachment — unloaded Ranger weapons", () => {
  const ids = ["player-one", "player-two", "player-three"];
  for (const actor of ids)
    for (const other of ids.filter((id) => id !== actor))
      it(`${actor}: attacks ${other} with an unloaded Ranger Bow`, () => {
        const champions = [0, 1, 2].map(attackChampion);
        const champion = champions[0]!;
        const setup = (id: string): GrandArchivePantheonPlayerSetup => ({
          id,
          name: id,
          startingChampionDefinitionId: champion.canonicalId,
          mainDeck: [{ definitionId: woodlandSquirrels.canonicalId, count: 40 }],
          materialDeck: champions.map((card) => ({ definitionId: card.canonicalId, count: 1 })),
          pantheon: {
            lesserBoonDefinitionId: lesserBoonOfDistance.canonicalId,
            greaterBoonDefinitionId: greaterBoonOfDetachment.canonicalId,
            barrierDefinitionId: pantheonBarrier.canonicalId,
          },
        });
        let game = GrandArchiveTestEngine.start(
          [
            ...champions,
            woodlandSquirrels,
            intricateLongbow,
            trainingSword,
            nonRangerBow,
            lesserBoonOfDistance,
            greaterBoonOfDetachment,
            pantheonBarrier,
          ],
          {
            mode: "pantheon",
            randomSeed: 43,
            firstPlayerId: actor,
            players: [setup("player-one"), setup("player-two"), setup("player-three")],
          },
          { validateDeckConstruction: false, skipPregameForTests: true },
        );
        advanceToMain(game, other);
        game.player(other).activateAbility(champion, "detachment-setup-a1");
        passEffectsStack(game);
        for (const next of champions.slice(1)) {
          for (let step = 0; step < 128; step++) {
            const wait = game.waitState();
            if (wait.kind === "materialization-choice" && wait.playerId === actor) break;
            if (wait.kind === "materialization-choice")
              game.player(wait.playerId).execute({ move: "skip-materialization" });
            else if (wait.kind === "opportunity") game.player(wait.playerId).pass();
            else throw new Error(`Unexpected ${wait.kind}`);
          }
          game.player(actor).materialize(next);
          passEffectsStack(game);
          advanceToMain(game, actor);
        }
        const hero = game.player(actor).card(champion, { zone: "field" }).objectId;
        const barrier = game.player(other).card(pantheonBarrier, { zone: "field" }).objectId;
        game
          .player(actor)
          .activateAbility(
            game.player(actor).card(champion, { zone: "field" }),
            "detachment-setup-a1",
          );
        passEffectsStack(game);
        game
          .player(actor)
          .activateAbility(
            game.player(actor).card(champion, { zone: "field" }),
            "detachment-setup-a4",
          );
        passEffectsStack(game);
        const bow = game.player(actor).card(intricateLongbow).objectId;
        const foreign = game.player(other).card(intricateLongbow).objectId;
        const wrongClass = game.player(actor).card(nonRangerBow).objectId;
        const attack = (weaponId = bow) =>
          game.player(actor).execute({
            move: "declare-attack",
            attackerId: hero,
            targetIds: [barrier],
            weaponIds: [weaponId],
          });
        const before = game.state;
        expect(() => attack()).toThrow();
        expect(game.state).toEqual(before);
        // A normal Sword proves the baseline attack is otherwise legal.
        attack(game.player(actor).card(trainingSword).objectId);
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(before))),
          ),
        );
        const boon = game.player(actor).card(greaterBoonOfDetachment, { zone: "pantheon" });
        game.player(actor).execute({ move: "bestow-boon", cardId: boon.objectId });
        passEffectsStack(game);
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
          ),
        );
        for (const weapon of [foreign, wrongClass]) {
          const state = game.state;
          expect(() => attack(weapon)).toThrow();
          expect(game.state).toEqual(state);
        }
        expect(game.state.objects[bow]!.states.has("loaded")).toBe(false);
        expect(game.state.objects[bow]!.counters.durability).toBe(4);
        attack();
        game.resolveCombatWithoutRetaliation();
        expect(game.state.objects[barrier]!.counters.durability).toBe(4);
        expect(game.state.objects[bow]!.counters.durability).toBe(3);
        expect(game.state.objects[bow]!.states.has("loaded")).toBe(false);
        advanceToMain(game, other);
        const opponentBefore = game.state;
        expect(() =>
          game.player(other).execute({
            move: "declare-attack",
            attackerId: game.player(other).card(champion, { zone: "field" }).objectId,
            targetIds: [game.player(actor).card(pantheonBarrier, { zone: "field" }).objectId],
            weaponIds: [foreign],
          }),
        ).toThrow();
        expect(game.state).toEqual(opponentBefore);
        advanceToMain(game, actor);
        game
          .player(actor)
          .activateAbility(
            game.player(actor).card(champion, { zone: "field" }),
            "detachment-setup-a5",
          );
        passEffectsStack(game);
        const hidden = game.state;
        expect(() => attack()).toThrow();
        expect(game.state).toEqual(hidden);
      });
});
