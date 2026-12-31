import { describe } from "vitest";

import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { labyrinthJeweledOpus } from "./labyrinth-jeweled-opus.ts";

/** @covers A58xZJJMz6-a1 */
describe("Labyrinth, Jeweled Opus — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: labyrinthJeweledOpus, discount: 3 });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fracturedMemories } from "../../P25/masteries/fractured-memories.ts";

/** @covers A58xZJJMz6-a4 */
for (const actor of ["p1", "p2"])
  for (const sheen of [35, 36, 40])
    for (const moved of [0, 1, 36])
      it(`${actor}: mastery=${sheen}, moved=${moved}`, () => {
        const champion = createClassBonusTestChampion(
          labyrinthJeweledOpus,
          false,
          "activation-discount",
        );
        const setup = entryConditionResponse(`labyrinth-sheen-${sheen}`, {
          kind: "sequence",
          effects: [
            { kind: "gain-mastery", player: "controller", mastery: "Fractured Memories" },
            {
              kind: "add-counter",
              subject: { kind: "mastery", player: "controller", name: "Fractured Memories" },
              counter: { named: "sheen" },
              amount: sheen,
            },
          ],
        });
        const owner = {
          champion,
          zones: { field: [labyrinthJeweledOpus], hand: [setup], "main-deck": [woodlandSquirrels] },
        };
        const foe = { champion, zones: { "main-deck": [woodlandSquirrels] } };
        const game = GrandArchiveTestEngine.startFixture({
          definitions: [fracturedMemories],
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1"),
          source = p.card(labyrinthJeweledOpus),
          target = q.card(champion);
        p.activate(setup);
        passEffectsStack(game);
        const before = structuredClone(game.state);
        if (sheen < 36) {
          expect(() =>
            p.activateAbility(source, "A58xZJJMz6-a4", {
              targets: { "target-1": [target.objectId] },
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        p.activateAbility(source, "A58xZJJMz6-a4", { targets: { "target-1": [target.objectId] } });
        expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
        passEffectsStack(game);
        expect(game.state.decision?.kind).toBe("resolve-effect-choice");
        const choice = structuredClone(game.state);
        for (const invalid of [-1, sheen + 1]) {
          expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
          expect(game.state).toEqual(choice);
        }
        answerDecision(game, "resolve-effect-choice", moved);
        passEffectsStack(game);
        expect(game.state.players[p.id]!.mastery!.counters["named:sheen"] ?? 0).toBe(sheen - moved);
        expect(game.state.objects[target.objectId]!.counters["named:sheen"] ?? 0).toBe(moved);
        expect(game.state.players[q.id]!.mastery).toBeUndefined();
      });

for (const actor of ["p1", "p2"])
  it(`${actor}: the chosen amount uses mastery counters remaining at resolution`, () => {
    const champion = createClassBonusTestChampion(
      labyrinthJeweledOpus,
      false,
      "activation-discount",
    );
    const mastery = {
      kind: "mastery" as const,
      player: "controller" as const,
      name: "Fractured Memories",
    };
    const setup = entryConditionResponse("labyrinth-set-36", {
      kind: "sequence",
      effects: [
        { kind: "gain-mastery", player: "controller", mastery: "Fractured Memories" },
        { kind: "add-counter", subject: mastery, counter: { named: "sheen" }, amount: 36 },
      ],
    });
    const reduce = entryConditionResponse("labyrinth-reduce-10", {
      kind: "remove-counter",
      subject: mastery,
      counter: { named: "sheen" },
      amount: 10,
    });
    const owner = {
      champion,
      zones: {
        field: [labyrinthJeweledOpus],
        hand: [setup, reduce],
        "main-deck": [woodlandSquirrels],
      },
    };
    const foe = { champion, zones: { "main-deck": [woodlandSquirrels] } };
    const game = GrandArchiveTestEngine.startFixture({
      definitions: [fracturedMemories],
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1"),
      target = q.card(champion);
    p.activate(setup);
    passEffectsStack(game);
    p.activateAbility(p.card(labyrinthJeweledOpus), "A58xZJJMz6-a4", {
      targets: { "target-1": [target.objectId] },
    });
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
    if (wait.playerId !== actor) game.player(wait.playerId).pass();
    p.activate(reduce);
    passEffectsStack(game);
    expect(game.state.players[p.id]!.mastery!.counters["named:sheen"]).toBe(26);
    expect(game.state.decision?.kind).toBe("resolve-effect-choice");
    expect(() => answerDecision(game, "resolve-effect-choice", 27)).toThrow();
    answerDecision(game, "resolve-effect-choice", 26);
    passEffectsStack(game);
    expect(game.state.players[p.id]!.mastery!.counters["named:sheen"] ?? 0).toBe(0);
    expect(game.state.objects[target.objectId]!.counters["named:sheen"]).toBe(26);
  });

import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";

/** @covers A58xZJJMz6-a2 @covers A58xZJJMz6-a3 */
for (const actor of ["p1", "p2"])
  for (const sheen of [9, 10, 17, 18])
    for (const enemyMemory of [6, 7])
      for (const rested of [false, true])
        it(`${actor}: sheen=${sheen}, opposing memory=${enemyMemory}, rested=${rested}`, () => {
          const champion = createClassBonusTestChampion(
            labyrinthJeweledOpus,
            false,
            "activation-discount",
          );
          const setup = entryConditionResponse(`labyrinth-conditions-${sheen}-${rested}`, {
            kind: "sequence",
            effects: [
              { kind: "gain-mastery", player: "controller", mastery: "Fractured Memories" },
              {
                kind: "add-counter",
                subject: { kind: "mastery", player: "controller", name: "Fractured Memories" },
                counter: { named: "sheen" },
                amount: sheen,
              },
              ...(rested
                ? [
                    {
                      kind: "rest" as const,
                      subject: { kind: "champion" as const, player: "controller" as const },
                    },
                  ]
                : []),
            ],
          });
          const owner = {
            champion,
            zones: {
              field: [labyrinthJeweledOpus],
              hand: [setup],
              memory: Array.from({ length: 8 }, () => woodlandSquirrels),
              "main-deck": [woodlandSquirrels, woodlandSquirrels],
            },
          };
          const foe = {
            champion,
            zones: {
              memory: Array.from({ length: enemyMemory }, () => woodlandSquirrels),
              "main-deck": [woodlandSquirrels],
            },
          };
          const game = GrandArchiveTestEngine.startFixture({
            definitions: [fracturedMemories],
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1"),
            hero = p.card(champion);
          p.activate(setup);
          passEffectsStack(game);
          const active = grandArchiveObjectActiveKeywords(
            game.program,
            game.state,
            game.state.objects[hero.objectId]!,
          );
          const granted = sheen >= 10 && enemyMemory <= 6 && !rested;
          for (const name of ["spellshroud", "stealth"])
            expect(active.some((keyword) => keyword.name === name)).toBe(granted);
          expect(
            grandArchiveObjectActiveKeywords(
              game.program,
              game.state,
              game.state.objects[q.card(champion).objectId]!,
            ).some((k) => k.name === "spellshroud"),
          ).toBe(false);
          const hand = p.zone("hand"),
            deck = p.zone("main-deck"),
            opponentHand = q.zone("hand");
          for (let i = 0; i < 64 && game.state.turn.phase !== "end"; i++) {
            const w = game.waitState();
            if (w.kind !== "opportunity") throw new Error(`Unexpected ${w.kind}`);
            game.player(w.playerId).pass();
          }
          passEffectsStack(game);
          expect(p.zone("hand")).toEqual(sheen >= 18 ? [...hand, deck[0]!] : hand);
          expect(p.zone("main-deck")).toEqual(sheen >= 18 ? deck.slice(1) : deck);
          expect(q.zone("hand")).toEqual(opponentHand);
        });

import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import type { GrandArchivePantheonPlayerSetup } from "@tcg/grand-archive-engine/runtime";
import { requireSingleFace } from "../../../testing/class-bonus-test-champion.ts";
import { lesserBoonOfApollo } from "../../PP1/boons/lesser-boon-of-apollo.ts";
import { greaterBoonOfHorses } from "../../PP1/boons/greater-boon-of-horses.ts";
import { pantheonBarrier } from "../../PP1/tokens/pantheon-barrier.ts";

it("checks the largest opposing memory in a three-player game", () => {
  const base = createClassBonusTestChampion(labyrinthJeweledOpus, false, "activation-discount");
  const champion: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
    ...base,
    layout: {
      kind: "single-faced",
      face: {
        ...requireSingleFace(base),
        abilities: [
          {
            id: "labyrinth-multiplayer-a1",
            kind: "activated",
            activation: "ability",
            text: "Set up condition.",
            cost: { kind: "pay-reserve", amount: 0 },
            effect: {
              kind: "sequence",
              effects: [
                { kind: "gain-mastery", player: "controller", mastery: "Fractured Memories" },
                {
                  kind: "add-counter",
                  subject: { kind: "mastery", player: "controller", name: "Fractured Memories" },
                  counter: { named: "sheen" },
                  amount: 10,
                },
                {
                  kind: "generate",
                  card: labyrinthJeweledOpus.canonicalId,
                  player: "controller",
                  destination: { zone: "field" },
                },
                {
                  kind: "for-each-player",
                  players: "each-opponent",
                  bindEachAs: "opponent",
                  effect: {
                    kind: "repeat",
                    count: 6,
                    effect: {
                      kind: "generate",
                      card: woodlandSquirrels.canonicalId,
                      player: { binding: "opponent" },
                      destination: { zone: "memory" },
                    },
                  },
                },
              ],
            },
          },
          {
            id: "labyrinth-multiplayer-a2",
            kind: "activated",
            activation: "ability",
            text: "Add one memory.",
            cost: { kind: "pay-reserve", amount: 0 },
            effect: {
              kind: "generate",
              card: woodlandSquirrels.canonicalId,
              player: "controller",
              destination: { zone: "memory" },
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
    mainDeck: [{ definitionId: woodlandSquirrels.canonicalId, count: 10 }],
    materialDeck: [{ definitionId: champion.canonicalId, count: 1 }],
    pantheon: {
      lesserBoonDefinitionId: lesserBoonOfApollo.canonicalId,
      greaterBoonDefinitionId: greaterBoonOfHorses.canonicalId,
      barrierDefinitionId: pantheonBarrier.canonicalId,
    },
  });
  const game = GrandArchiveTestEngine.start(
    [
      champion,
      woodlandSquirrels,
      fracturedMemories,
      labyrinthJeweledOpus,
      lesserBoonOfApollo,
      greaterBoonOfHorses,
      pantheonBarrier,
    ],
    {
      mode: "pantheon",
      firstPlayerId: "p1",
      randomSeed: 3,
      players: [setup("p1"), setup("p2"), setup("p3")],
    },
    { validateDeckConstruction: false, skipPregameForTests: true },
  );
  const p = game.player("p1"),
    q = game.player("p2"),
    r = game.player("p3"),
    hero = p.card(champion);
  const protectedNow = () =>
    grandArchiveObjectActiveKeywords(
      game.program,
      game.state,
      game.state.objects[hero.objectId]!,
    ).some((k) => k.name === "spellshroud");
  p.activateAbility(hero, "labyrinth-multiplayer-a1");
  passEffectsStack(game);
  expect(q.zone("memory")).toHaveLength(6);
  expect(r.zone("memory")).toHaveLength(6);
  expect(protectedNow()).toBe(true);
  const wait = game.waitState();
  if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
  if (wait.playerId !== q.id) game.player(wait.playerId).pass();
  q.activateAbility(q.card(champion), "labyrinth-multiplayer-a2");
  passEffectsStack(game);
  expect(q.zone("memory")).toHaveLength(7);
  expect(r.zone("memory")).toHaveLength(6);
  expect(protectedNow()).toBe(false);
});
