import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  previewGrandArchiveAbilityActivation,
  previewGrandArchiveCardActivation,
} from "@tcg/grand-archive-engine/simulator";
import { reciprocityDorumegiasCall as card } from "./reciprocity-dorumegias-call.ts";
import { automatonDrone } from "../../ALC/tokens/automaton-drone.ts";
import { gloamspireBlackMarket as market } from "../../ALC/domains/gloamspire-black-market.ts";
import { prismaticSanctuary as sanctuary } from "../../FTC/domains/prismatic-sanctuary.ts";
import { exaltedDorumegianThrone as throne } from "../../ALC/domains/exalted-dorumegian-throne.ts";
import { woodlandSquirrels as fuel } from "../../DOA/allies/woodland-squirrels.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import {
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { advanceToRecollection } from "../../../testing/aging-potion.ts";

function fixture({
  actor = "p1",
  domains = 0,
  name = "Tonoris",
  level = 2,
  field = false,
  materialize = false,
  opposingTurn = false,
} = {}) {
  const champion = enableAllTestElements(
    grantTestChampionLevel(lineageTestChampion(name, 0), level),
  );
  const player = (id: string) => ({
    id,
    champion,
    zones: {
      "material-deck": field ? [] : [card],
      field: [
        ...(field ? [card] : []),
        ...(id === actor ? [market, sanctuary, throne].slice(0, domains) : [market]),
      ],
      hand: Array.from({ length: 9 }, () => fuel),
      "main-deck": Array.from({ length: 5 }, () => fuel),
    },
  });
  const game = GrandArchiveTestEngine.startFixture({
    definitions: [automatonDrone],
    firstPlayer: (actor === "p1") !== opposingTurn ? "playerOne" : "playerTwo",
    phase: materialize ? "materialize" : "main",
    playerOne: player("p1"),
    playerTwo: player("p2"),
  });
  const p = game.player(actor),
    source = p.card(card);
  const payment = (n: number) =>
    p
      .cards(fuel, { zone: "hand" })
      .slice(0, n)
      .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
  return { game, p, source, payment };
}
/** @covers mSOHJGjrIu-a1 */
describe("Reciprocity — discounted material-deck activation", () => {
  for (const actor of ["p1", "p2"])
    for (const [domains, cost] of [
      [0, 6],
      [1, 3],
      [2, 0],
      [3, 0],
    ])
      it(`${actor}: ${domains} own non-token domains cost ${cost}`, () => {
        const { game, p, source, payment } = fixture({ actor, domains });
        const command = {
          move: "activate-card",
          cardId: source.objectId,
          reservePayment: payment(cost!),
        } as const;
        const before = structuredClone(game.state);
        const preview = previewGrandArchiveCardActivation(game.program, game.state, {
          playerId: p.id,
          expectedStateVersion: game.state.stateVersion,
          command,
        });
        expect(preview.status, JSON.stringify(preview)).toBe("ready");
        expect(game.state).toEqual(before);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          current.player(actor).execute(command);
          expect(current.player(actor).zone("memory")).toHaveLength(cost!);
          passEffectsStack(current);
          expect(current.state.objects[source.objectId]?.zone).toBe("field");
          expect(current.state.objects[source.objectId]?.counters.durability).toBe(2);
        }
        expect(copy.state).toEqual(game.state);
      });
  it("requires Tonoris for the alternate permission", () => {
    const { game, p, source, payment } = fixture({ name: "Other", domains: 2 }),
      before = structuredClone(game.state);
    expect(() => p.activate(source, { reservePayment: payment(0) })).toThrow();
    expect(game.state).toEqual(before);
  });
  for (const name of ["Tonoris", "Other"])
    it(`ordinary materialization costs zero for ${name}`, () => {
      const { game, p, source } = fixture({ name, materialize: true });
      p.materialize(source);
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]?.zone).toBe("field");
      expect(p.zone("memory")).toHaveLength(0);
    });
});
/** @covers mSOHJGjrIu-a2 */
describe("Reciprocity — Upkeep-only negation", () => {
  for (const actor of ["p1", "p2"])
    it(`${actor}: negates a real Upkeep trigger and summons only on resolution`, () => {
      const { game, p, source } = fixture({ actor, field: true, domains: 1, opposingTurn: true });
      advanceToRecollection(game, p.id);
      const upkeep = game.state.stack.at(-1)!;
      expect(upkeep).toMatchObject({
        kind: "triggered-ability",
        ability: { label: { name: "Upkeep" } },
      });
      p.activateAbility(source, "mSOHJGjrIu-a2", { targets: { "target-stack-item": [upkeep.id] } });
      expect(game.state.objects[source.objectId]?.states.has("rested")).toBe(true);
      expect(p.cards(automatonDrone)).toHaveLength(0);
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        passEffectsStack(current);
        expect(current.player(actor).cards(market, { zone: "field" })).toHaveLength(1);
        expect(current.player(actor).cards(automatonDrone, { zone: "field" })).toHaveLength(1);
        expect(current.state.stack).toHaveLength(0);
      }
      expect(copy.state).toEqual(game.state);
    });
  it("rejects activated abilities even if their source also has Upkeep", () => {
    const { game, p, source } = fixture({ field: true, domains: 1 });
    p.activateAbility(market, "waf8urrqtj-a1");
    const target = game.state.stack.at(-1)!;
    const before = structuredClone(game.state);
    const command = {
      move: "activate-ability",
      sourceId: source.objectId,
      abilityId: "mSOHJGjrIu-a2",
      targets: { "target-stack-item": [target.id] },
    } as const;
    expect(() => p.execute(command)).toThrow();
    expect(game.state).toEqual(before);
    const preview = previewGrandArchiveAbilityActivation(game.program, game.state, {
      playerId: p.id,
      expectedStateVersion: game.state.stateVersion,
      command: { ...command, targets: undefined },
    });
    expect(preview.steps.find((s) => s.kind === "targets")).toMatchObject({ candidateIds: [] });
  });
  it("rejects card activations", () => {
    const { game, p, source } = fixture({ field: true });
    p.activate(p.cards(fuel, { zone: "hand" })[0]!);
    const before = structuredClone(game.state);
    expect(() =>
      p.activateAbility(source, "mSOHJGjrIu-a2", {
        targets: { "target-stack-item": [game.state.stack.at(-1)!.id] },
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
  });
  for (const [name, level, allowed] of [
    ["Tonoris", 1, false],
    ["Tonoris", 2, true],
    ["Tonoris", 3, true],
    ["Other", 2, false],
  ] as const)
    it(`zero targets: ${name} level ${level} allowed=${allowed}`, () => {
      const { game, p, source } = fixture({ field: true, name, level }),
        before = structuredClone(game.state);
      const activate = () =>
        p.activateAbility(source, "mSOHJGjrIu-a2", { targets: { "target-stack-item": [] } });
      if (!allowed) {
        expect(activate).toThrow();
        expect(game.state).toEqual(before);
        return;
      }
      activate();
      expect(() => activate()).toThrow();
      resolveEntryTop(game);
      expect(p.cards(automatonDrone, { zone: "field" })).toHaveLength(1);
    });
});

import { distilledAtrophy } from "../../ALC/items/distilled-atrophy.ts";
import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { advanceToMain } from "../../../testing/decisions.ts";
import { requireSingleFace } from "../../../testing/class-bonus-test-champion.ts";

for (const [domain, allowed] of [
  [sanctuary, true],
  [distilledAtrophy, false],
] as const)
  it(`targets only the stack ability's Upkeep label: ${domain.slug}=${allowed}`, () => {
    const champion = enableAllTestElements(
      grantTestChampionLevel(lineageTestChampion("Tonoris", 0), 2),
    );
    const game = GrandArchiveTestEngine.startFixture({
      definitions: [automatonDrone],
      firstPlayer: "playerTwo",
      playerOne: {
        champion,
        zones: { field: [card, domain], memory: [fuel], "main-deck": [fuel, fuel, fuel] },
      },
      playerTwo: { champion, zones: { "main-deck": [fuel, fuel, fuel] } },
    });
    const p = game.player("player-one");
    advanceToRecollection(game, p.id);
    const target = game.state.stack.at(-1)!;
    expect(target.kind).toBe("triggered-ability");
    const source = p.card(card),
      command = {
        move: "activate-ability",
        sourceId: source.objectId,
        abilityId: "mSOHJGjrIu-a2",
        targets: { "target-stack-item": [target.id] },
      } as const;
    const before = structuredClone(game.state);
    const preview = previewGrandArchiveAbilityActivation(game.program, game.state, {
      playerId: p.id,
      expectedStateVersion: game.state.stateVersion,
      command,
    });
    if (!allowed) {
      expect(preview.status).toBe("invalid");
      expect(() => p.execute(command)).toThrow();
      expect(game.state).toEqual(before);
      passEffectsStack(game);
      expect(game.state.objects[p.card(domain).objectId]?.counters["named:age"]).toBe(1);
      return;
    }
    expect(preview.status).toBe("ready");
    p.execute(command);
    passEffectsStack(game);
    expect(p.cards(domain, { zone: "field" })).toHaveLength(1);
    expect(p.cards(automatonDrone, { zone: "field" })).toHaveLength(1);
  });

it("does not count a token domain, a domain in the graveyard, or opposing domains", () => {
  const face = requireSingleFace(market);
  const token: GrandArchiveAnyCard<GrandArchiveAbilityDefinition> = {
    canonicalId: "test-domain-token",
    slug: "test-domain-token",
    definitionKind: "token-representation",
    layout: {
      kind: "single-faced",
      face: {
        ...face,
        id: "test-domain-token:face:default",
        catalogId: "test-domain-token",
        name: "Test Domain Token",
        typeLine: { ...face.typeLine, supertypes: [] },
        abilities: [],
      },
    },
  };
  const champion = enableAllTestElements(lineageTestChampion("Tonoris", 0));
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      champion,
      zones: {
        "material-deck": [card],
        field: [token],
        graveyard: [market],
        hand: Array.from({ length: 6 }, () => fuel),
      },
    },
    playerTwo: { champion, zones: { field: [market, sanctuary] } },
  });
  const p = game.player("player-one"),
    source = p.card(card),
    payments = p
      .cards(fuel, { zone: "hand" })
      .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
  const before = structuredClone(game.state);
  expect(() => p.activate(source, { reservePayment: payments.slice(0, 3) })).toThrow();
  expect(game.state).toEqual(before);
  p.activate(source, { reservePayment: payments });
  passEffectsStack(game);
  expect(game.state.objects[source.objectId]?.zone).toBe("field");
});

it("rejects excessive/short payment and foreign or opposing-turn activation", () => {
  const { game, p, source, payment } = fixture({ domains: 1 });
  const before = structuredClone(game.state);
  for (const reservePayment of [
    payment(2),
    payment(4),
    [payment(1)[0]!, payment(1)[0]!, payment(1)[0]!],
  ]) {
    expect(() => p.activate(source, { reservePayment })).toThrow();
    expect(game.state).toEqual(before);
  }
  expect(() => p.activate(game.player("p2").card(card), { reservePayment: payment(3) })).toThrow();
  expect(game.state).toEqual(before);
  advanceToMain(game, "p2");
  game.player("p2").pass();
  const later = structuredClone(game.state);
  expect(() => p.activate(source, { reservePayment: payment(3) })).toThrow();
  expect(game.state).toEqual(later);
});
