import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import type { GrandArchivePantheonPlayerSetup } from "@tcg/grand-archive-engine/runtime";
import { describe, expect, it } from "vitest";
import { lineageTestChampion } from "./testing/champion-lineage.ts";
import { requireSingleFace } from "./testing/class-bonus-test-champion.ts";
import { scenarioHandles } from "./testing/card-scenario.ts";
import { advanceToMain, passEffectsStack } from "./testing/decisions.ts";
import { pantheonBarrier } from "./cards/PP1/tokens/pantheon-barrier.ts";
import { woodlandSquirrels } from "./cards/DOA/allies/woodland-squirrels.ts";
import {
  safeguardTemplar,
  greaterBoonOfFaust,
  lesserBoonOfFaust,
  piousDevotee,
  corruptedFarmhand,
  devotionsGuidance,
  extractConsciousness,
  showDevotion,
} from "./testing/review-set.ts";

type Card = GrandArchiveCard<GrandArchiveAbilityDefinition>;

// Isolate the shared association from Faust's unrelated simultaneous-choice
// abilities. Bestow both fixture cards through normal public commands.
function boon(source: Card, name: string): Card {
  const face = requireSingleFace(source);
  return {
    ...source,
    layout: {
      kind: "single-faced",
      face: {
        ...face,
        name: face.name.replace("Faust", name),
        cost: { kind: "reserve", amount: 0 },
        abilities: [],
      },
    },
  };
}
function fixture(source: Card, lesserName: string, greaterName: string) {
  const lesser = boon(lesserBoonOfFaust, lesserName);
  const greater = boon(greaterBoonOfFaust, greaterName);
  const base = lineageTestChampion("Devotion", 0);
  const face = requireSingleFace(base);
  const champion: Card = {
    ...base,
    layout: {
      kind: "single-faced",
      face: {
        ...face,
        elements: ["TERA", "NORM"],
        abilities: [
          {
            kind: "activated",
            activation: "ability",
            id: "devotion-a3",
            text: "Destroy your barriers.",
            cost: { kind: "pay-reserve", amount: 0 },
            effect: {
              kind: "destroy",
              subject: {
                kind: "each",
                collection: {
                  zones: ["field"],
                  player: "controller",
                  filter: { kind: "subtype", oneOf: ["BARRIER"] },
                },
              },
            },
          },
          {
            kind: "activated",
            activation: "ability",
            id: "devotion-a2",
            text: "Deal 3 to your champion.",
            cost: { kind: "pay-reserve", amount: 0 },
            effect: {
              kind: "deal-damage",
              recipient: { kind: "champion", player: "controller" },
              source: { kind: "source" },
              amount: 3,
            },
          },
          {
            kind: "activated",
            activation: "ability",
            id: "devotion-a1",
            text: "Supply the test card, payment cards and memory.",
            cost: { kind: "pay-reserve", amount: 0 },
            effect: {
              kind: "sequence",
              effects: [
                { kind: "draw", amount: 7, player: "controller" },
                { kind: "draw", amount: 2, player: "each-player", to: "memory" },
                {
                  kind: "generate",
                  player: "controller",
                  card: source.canonicalId,
                  destination: { zone: "hand" },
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
    mainDeck: [{ definitionId: woodlandSquirrels.canonicalId, count: 35 }],
    materialDeck: [{ definitionId: champion.canonicalId, count: 1 }],
    pantheon: {
      lesserBoonDefinitionId: lesser.canonicalId,
      greaterBoonDefinitionId: greater.canonicalId,
      barrierDefinitionId: pantheonBarrier.canonicalId,
    },
  });
  const game = GrandArchiveTestEngine.start(
    [source, champion, lesser, greater, pantheonBarrier, woodlandSquirrels],
    {
      mode: "pantheon",
      firstPlayerId: "p1",
      randomSeed: 19,
      players: [setup("p1"), setup("p2"), setup("p3")],
    },
    { validateDeckConstruction: false, skipPregameForTests: true },
  );
  const p = game.player("p1"),
    q = game.player("p2"),
    r = game.player("p3");
  advanceToMain(game, p.id);
  p.activateAbility(champion, "devotion-a1");
  passEffectsStack(game);
  const bestow = (card: Card, actor = p) => {
    const cardId = actor.card(card).objectId;
    expect(game.state.objects[cardId]?.facing).toBe("face-down");
    const command = { move: "bestow-boon" as const, cardId };
    actor.execute(command);
    passEffectsStack(game);
    expect(game.state.objects[cardId]?.facing).toBe("face-up");
    expect(game.tryExecute(actor.id, command).ok).toBe(false);
  };
  const cost = requireSingleFace(source).cost;
  if (cost.kind !== "reserve" || typeof cost.amount !== "number")
    throw new Error("Expected reserve cost");
  const payment = p
    .cards(woodlandSquirrels, { zone: "hand" })
    .slice(0, cost.amount)
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
  const command = {
    move: "activate-card" as const,
    cardId: p.card(source).objectId,
    reservePayment: payment,
  };
  return { game, p, q, r, lesser, greater, bestow, command, champion };
}

describe("Devotion in a three-player Pantheon", () => {
  for (const [first, second, count, devoted] of [
    ["Faust", "Faust", 0, false],
    ["Faust", "Faust", 1, false],
    ["Faust", "Rosen", 2, false],
    ["Rosen", "Rosen", 2, true],
    ["Faust", "Faust", 2, true],
  ] as const) {
    for (const card of [showDevotion, piousDevotee, devotionsGuidance]) {
      it(`${card.slug} with ${count} face-up boons of ${first} and ${second}`, () => {
        const { game, p, q, bestow, lesser, greater, command, champion } = fixture(
          card,
          first,
          second,
        );
        if (count > 0) bestow(lesser);
        if (count > 1) bestow(greater);
        const target = q.card(champion).objectId;
        const before = p.zone("main-deck").length;
        p.execute(
          card === devotionsGuidance ? { ...command, targets: { "target-1": [target] } } : command,
        );
        passEffectsStack(game);
        expect(before - p.zone("main-deck").length).toBe(
          Number(card === showDevotion) + Number(devoted),
        );
        if (card === devotionsGuidance)
          expect(game.state.objects[target]?.states.has("marked")).toBe(true);
      });
    }
    it(`checks that Corrupted Farmhand specifically needs Faust (${count}, ${first}, ${second})`, () => {
      const { game, p, bestow, lesser, greater, command } = fixture(
        corruptedFarmhand,
        first,
        second,
      );
      if (count > 0) bestow(lesser);
      if (count > 1) bestow(greater);
      expect(game.tryExecute(p.id, command).ok).toBe(devoted && first === "Faust");
    });
    it(`applies Extract Consciousness once per qualifying opponent (${count}, ${first}, ${second})`, () => {
      const { game, p, q, r, bestow, lesser, greater, command } = fixture(
        extractConsciousness,
        first,
        second,
      );
      if (count > 0) bestow(lesser);
      if (count > 1) bestow(greater);
      p.execute({ ...command, targets: { "target-player": [q.id] } });
      passEffectsStack(game);
      expect(q.zone("memory")).toHaveLength(1);
      expect(r.zone("memory")).toHaveLength(devoted && first === "Faust" ? 1 : 2);
      expect(p.zone("memory")).toHaveLength(4);
    });
  }
});
for (const boons of [0, 2, 3, 4]) {
  it(`Safeguard Templar counts face-up boons across pantheons for its bonus and one shared shield of ${boons}`, () => {
    const { game, p, q, lesser, greater, bestow, champion, command } = fixture(
      safeguardTemplar,
      "Faust",
      "Faust",
    );
    const { object, stat } = scenarioHandles(game, p.id, q.id);
    p.execute(command);
    passEffectsStack(game);
    const templar = p.card(safeguardTemplar);
    expect(stat(templar, "power")).toBe(2);
    if (boons >= 2) {
      bestow(lesser);
      bestow(greater);
    }
    advanceToMain(game, q.id);
    if (boons >= 3) bestow(lesser, q);
    expect(stat(templar, "power")).toBe(2);
    if (boons === 4) bestow(greater, q);
    expect(stat(templar, "power")).toBe(boons === 4 ? 4 : 2);
    advanceToMain(game, p.id);
    const hero = p.card(champion);
    // Remove the normal Pantheon redirection before testing the Templar's own shield.
    p.activateAbility(hero, "devotion-a3");
    passEffectsStack(game);
    expect(p.cards(pantheonBarrier, { zone: "field" })).toHaveLength(0);
    p.activateAbility(templar, "45vkg8yB4o-a2", { targets: { "target-1": [hero.objectId] } });
    expect(object(templar).zone).toBe("graveyard");
    passEffectsStack(game);
    const start = object(hero).damage;
    for (const n of [1, 2]) {
      p.activateAbility(hero, "devotion-a2");
      passEffectsStack(game);
      expect(object(hero).damage - start).toBe(Math.max(0, 3 * n - boons));
    }
  });
}
