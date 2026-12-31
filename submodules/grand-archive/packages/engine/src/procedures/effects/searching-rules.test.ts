import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAnyCard,
  GrandArchiveEffect,
  GrandArchiveZone,
} from "@tcg/grand-archive-types";
import { describe, expect, it } from "vitest";
import { grandArchivePlayerId, type GrandArchiveObjectId } from "../../game/identity.ts";
import {
  createGrandArchiveMatchInitialState,
  type GrandArchiveStandardPlayerSetup,
} from "../game-flow/initialize.ts";
import { GrandArchiveTransactionKernel } from "../../kernel/kernel.ts";
import { listGrandArchiveLegalCommands } from "../../commands/legal-commands.ts";
import { createGrandArchiveMatchProgram } from "../../kernel/match-program.ts";
import { GrandArchiveMatchRuntime } from "../game-flow/runtime.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../../snapshot/snapshot.ts";

function card(
  canonicalId: string,
  type: "ACTION" | "CHAMPION",
  abilities: readonly GrandArchiveAbilityDefinition[] = [],
  subtypes: readonly string[] = [],
): GrandArchiveAnyCard<GrandArchiveAbilityDefinition> {
  return {
    canonicalId,
    slug: canonicalId,
    definitionKind: "card",
    layout: {
      kind: "single-faced",
      face: {
        id: `${canonicalId}:face:default`,
        catalogId: canonicalId,
        name: canonicalId,
        cost: type === "CHAMPION" ? { kind: "memory", amount: 0 } : { kind: "reserve", amount: 0 },
        typeLine: { supertypes: [], types: [type], classes: ["MAGE"], subtypes },
        elements: ["NORM"],
        ...(type === "ACTION" ? { speed: "slow" as const } : {}),
        stats: type === "CHAMPION" ? { level: 0, life: 20 } : {},
        rulesText: "",
        abilities,
      },
    },
  };
}

const champion = card("search-rules-champion", "CHAMPION");
const target = card("search-rules-target", "ACTION", [], ["TARGET"]);
const filler = card("search-rules-filler", "ACTION");

type SearchableZone = Exclude<GrandArchiveZone, "effects-stack" | "field" | "pantheon">;

function searchEffect(zone: SearchableZone, filtered: boolean, amount = 1): GrandArchiveEffect {
  return {
    kind: "search",
    player: "controller",
    zone,
    selection: {
      id: "searched-card",
      kind: "choice",
      declared: "resolution",
      chooser: "controller",
      count: { kind: "exactly", amount },
      candidates: {
        kind: "card",
        zones: [zone],
        relationship: "zone-of",
        player: "controller",
        ...(filtered ? { filter: { kind: "subtype" as const, oneOf: ["TARGET"] } } : {}),
      },
    },
  };
}

interface SearchOptions {
  play?: boolean;
  faceUp?: boolean;
  revealSearch?: boolean;
  revealFirst?: boolean;
  intervene?: boolean;
}
function sourceCard(
  zone: SearchableZone,
  filtered: boolean,
  amount: number,
  options: SearchOptions = {},
) {
  const search = searchEffect(zone, filtered, amount);
  if (search.kind !== "search") throw new Error("Expected search");
  const effects: [GrandArchiveEffect, ...GrandArchiveEffect[]] = [
    { ...search, ...(options.revealSearch ? { reveal: true } : {}) },
    ...(options.intervene
      ? [{ kind: "draw" as const, player: "controller" as const, amount: 0 }]
      : []),
    ...(options.play
      ? [
          {
            kind: "activate-card" as const,
            subject: { kind: "bound" as const, binding: "searched-card" },
          },
        ]
      : []),
  ];
  if (options.revealFirst)
    effects.unshift({
      kind: "reveal",
      player: "controller",
      selection: { ...search.selection, id: "revealed-card" },
    });
  return card(
    `search-rules-source-${zone}-${filtered ? "filtered" : "plain"}-${amount}`,
    "ACTION",
    [
      {
        id: "searchRulesSource-a1",
        kind: "card-resolution",
        text: "Search for the test card.",
        effect: { kind: "sequence", effects },
      },
    ],
  );
}

function setup(zone: SearchableZone, filtered: boolean, amount = 1, options: SearchOptions = {}) {
  const source = sourceCard(zone, filtered, amount, options);
  const program = createGrandArchiveMatchProgram([champion, target, filler, source]);
  const player = (id: "p1" | "p2"): GrandArchiveStandardPlayerSetup => ({
    id,
    name: id,
    mainDeck: [
      { definitionId: source.canonicalId, count: id === "p1" ? 1 : 0 },
      { definitionId: target.canonicalId, count: id === "p1" ? amount : 0 },
      { definitionId: filler.canonicalId, count: 9 },
    ],
    materialDeck: [{ definitionId: champion.canonicalId, count: 1 }],
    startingChampionDefinitionId: champion.canonicalId,
  });
  const initial = createGrandArchiveMatchInitialState(
    program,
    {
      mode: "standard",
      players: [player("p1"), player("p2")],
      firstPlayerId: "p1",
      randomSeed: 119,
    },
    { validateDeckConstruction: false, skipPregameForTests: true },
  );
  const p1 = grandArchivePlayerId("p1");
  const sourceObject = Object.values(initial.objects).find(
    (object) => object.ownerId === p1 && object.definitionId === source.canonicalId,
  );
  const targetObjects = Object.values(initial.objects).filter(
    (object) => object.ownerId === p1 && object.definitionId === target.canonicalId,
  );
  if (!sourceObject || targetObjects.length !== amount) {
    throw new Error("Missing search rules fixture objects");
  }
  const prepared = new GrandArchiveTransactionKernel().transact(initial, [
    ...(sourceObject.zone === "hand"
      ? []
      : [
          {
            type: "object-moved" as const,
            objectId: sourceObject.id,
            from: sourceObject.zone,
            to: "hand" as const,
          },
        ]),
    ...targetObjects.flatMap((targetObject) =>
      targetObject.zone === zone
        ? []
        : [
            {
              type: "object-moved" as const,
              objectId: targetObject.id,
              from: targetObject.zone,
              to: zone,
            },
          ],
    ),
  ]).state;
  return {
    program,
    runtime: new GrandArchiveMatchRuntime(
      program,
      options.faceUp
        ? {
            ...prepared,
            objects: Object.fromEntries(
              Object.entries(prepared.objects).map(([id, object]) => [
                id,
                targetObjects.some((target) => target.id === id)
                  ? { ...object, facing: "face-up" as const }
                  : object,
              ]),
            ),
          }
        : prepared,
    ),
    p1,
    p2: grandArchivePlayerId("p2"),
    sourceId: sourceObject.id,
    targetId: targetObjects[0]!.id,
    targetIds: targetObjects.map((object) => object.id),
  };
}

function resolveToSearchDecision(fixture: {
  readonly runtime: GrandArchiveMatchRuntime;
  readonly p1: ReturnType<typeof grandArchivePlayerId>;
  readonly p2: ReturnType<typeof grandArchivePlayerId>;
  readonly sourceId: GrandArchiveObjectId;
}) {
  expect(
    fixture.runtime.execute(
      { move: "activate-card", cardId: fixture.sourceId },
      { playerId: fixture.p1 },
    ).ok,
  ).toBe(true);
  expect(fixture.runtime.execute({ move: "pass" }, { playerId: fixture.p1 }).ok).toBe(true);
  expect(fixture.runtime.execute({ move: "pass" }, { playerId: fixture.p2 }).ok).toBe(true);
  expect(fixture.runtime.state.decision).toMatchObject({ kind: "resolve-effect-choice" });
}

function emptySearchCommand(runtime: GrandArchiveMatchRuntime) {
  const decision = runtime.state.decision;
  if (!decision) throw new Error("Expected a search decision");
  return listGrandArchiveLegalCommands(runtime.program, runtime.state, decision.playerId).find(
    ({ command }) => command.move === "answer-decision" && JSON.stringify(command.answer) === "[]",
  );
}

describe("Grand Archive searching and finding", () => {
  it("allows a filtered private-zone search to fail to find and preserves that permission in snapshots", () => {
    const fixture = setup("main-deck", true);
    resolveToSearchDecision(fixture);
    expect(fixture.runtime.state.decision).toMatchObject({ mayFailToFind: true });

    const restored = new GrandArchiveMatchRuntime(
      fixture.program,
      restoreGrandArchiveMatchSnapshot(
        fixture.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(fixture.runtime.state))),
      ),
    );
    const command = emptySearchCommand(restored);
    expect(command).toBeDefined();
    const result = restored.execute(command!.command, { playerId: fixture.p1 });
    if (!result.ok) throw new Error(result.message);
    expect(result.events).toContainEqual(
      expect.objectContaining({ type: "cards-searched", objectIds: [] }),
    );
    expect(restored.state.objects[fixture.targetId]?.zone).toBe("main-deck");
  });

  it("requires a card for an unfiltered private-zone search when a legal card exists", () => {
    const fixture = setup("main-deck", false);
    resolveToSearchDecision(fixture);
    expect(fixture.runtime.state.decision).not.toHaveProperty("mayFailToFind");
    expect(emptySearchCommand(fixture.runtime)).toBeUndefined();
  });

  it("adds zero without weakening a filtered search's non-empty exact count", () => {
    const fixture = setup("main-deck", true, 2);
    resolveToSearchDecision(fixture);
    const decision = fixture.runtime.state.decision;
    if (!decision) throw new Error("Expected a filtered private search decision");
    const partial = fixture.runtime.execute(
      {
        move: "answer-decision",
        decisionId: decision.id,
        stateVersion: decision.stateVersion,
        answer: [fixture.targetIds[0]!],
      },
      { playerId: fixture.p1 },
    );
    expect(partial.ok).toBe(false);
    expect(fixture.runtime.state.decision?.id).toBe(decision.id);
    expect(emptySearchCommand(fixture.runtime)).toBeDefined();
  });

  it.each([true, false])(
    "checks whether the continuously revealed top card matches (%s)",
    (matches) => {
      const fixture = setup("main-deck", true);
      const state = fixture.runtime.state;
      const deck = state.zones[fixture.p1]["main-deck"];
      const top = matches ? fixture.targetId : deck.find((id) => id !== fixture.targetId);
      if (!top) throw new Error("Expected top card");
      const prepared = new GrandArchiveTransactionKernel().transact(
        {
          ...state,
          zones: {
            ...state.zones,
            [fixture.p1]: {
              ...state.zones[fixture.p1],
              "main-deck": [top, ...deck.filter((id) => id !== top)],
            },
          },
        },
        [
          {
            type: "player-state-changed",
            playerId: fixture.p1,
            state: "top-main-deck-revealed",
            value: true,
          },
        ],
      ).state;
      fixture.runtime = new GrandArchiveMatchRuntime(fixture.program, prepared);
      expect(
        fixture.runtime.execute(
          { move: "activate-card", cardId: fixture.sourceId },
          { playerId: fixture.p1 },
        ).ok,
      ).toBe(true);
      expect(fixture.runtime.execute({ move: "pass" }, { playerId: fixture.p1 }).ok).toBe(true);
      expect(fixture.runtime.execute({ move: "pass" }, { playerId: fixture.p2 }).ok).toBe(true);
      if (matches) {
        expect(fixture.runtime.state.decision).toBeNull();
        expect(fixture.runtime.state.eventHistory).toContainEqual(
          expect.objectContaining({ type: "cards-searched", objectIds: [fixture.targetId] }),
        );
      } else {
        expect(fixture.runtime.state.decision).toMatchObject({
          kind: "resolve-effect-choice",
          mayFailToFind: true,
        });
        expect(emptySearchCommand(fixture.runtime)).toBeDefined();
      }
    },
  );

  it("does not allow failure to find for a filtered search of a public zone", () => {
    const fixture = setup("graveyard", true);
    expect(
      fixture.runtime.execute(
        { move: "activate-card", cardId: fixture.sourceId },
        { playerId: fixture.p1 },
      ).ok,
    ).toBe(true);
    expect(fixture.runtime.execute({ move: "pass" }, { playerId: fixture.p1 }).ok).toBe(true);
    expect(fixture.runtime.execute({ move: "pass" }, { playerId: fixture.p2 }).ok).toBe(true);

    // The only legal public card is mandatory and therefore selected without a prompt.
    expect(fixture.runtime.state.decision).toBeNull();
    expect(fixture.runtime.state.eventHistory).toContainEqual(
      expect.objectContaining({ type: "cards-searched", objectIds: [fixture.targetId] }),
    );
  });
});

describe("private search play continuation", () => {
  const cases: readonly {
    name: string;
    zone: SearchableZone;
    filtered: boolean;
    options: SearchOptions;
    optional: boolean;
    amount?: number;
  }[] = [
    {
      name: "private multi-card search",
      zone: "memory",
      filtered: true,
      options: {},
      optional: false,
      amount: 2,
    },
    {
      name: "private single-card search",
      zone: "memory",
      filtered: true,
      options: {},
      optional: true,
    },
    { name: "public zone search", zone: "graveyard", filtered: true, options: {}, optional: false },
    {
      name: "unfiltered private search",
      zone: "memory",
      filtered: false,
      options: {},
      optional: false,
    },
    {
      name: "publicly face-up candidate",
      zone: "memory",
      filtered: true,
      options: { faceUp: true },
      optional: false,
    },
    {
      name: "card revealed by the search",
      zone: "memory",
      filtered: true,
      options: { revealSearch: true },
      optional: false,
    },
    {
      name: "card revealed earlier in the resolution",
      zone: "memory",
      filtered: true,
      options: { revealFirst: true },
      optional: false,
    },
    {
      name: "intervening instruction",
      zone: "memory",
      filtered: true,
      options: { intervene: true },
      optional: false,
    },
  ];
  for (const entry of cases)
    it(`${entry.name} preserves only its permitted decline`, () => {
      const f = setup(entry.zone, entry.filtered, entry.amount ?? 1, {
        play: true,
        ...entry.options,
      });
      expect(
        f.runtime.execute({ move: "activate-card", cardId: f.sourceId }, { playerId: f.p1 }).ok,
      ).toBe(true);
      expect(f.runtime.execute({ move: "pass" }, { playerId: f.p1 }).ok).toBe(true);
      expect(f.runtime.execute({ move: "pass" }, { playerId: f.p2 }).ok).toBe(true);
      const choice = f.runtime.state.decision;
      if (choice?.kind === "resolve-effect-choice") {
        const result = f.runtime.execute(
          {
            move: "answer-decision",
            decisionId: choice.id,
            stateVersion: choice.stateVersion,
            answer: f.targetIds,
          },
          { playerId: f.p1 },
        );
        expect(result.ok, result.ok ? "" : result.message).toBe(true);
      }
      const decision = f.runtime.state.decision;
      expect(decision?.kind).toBe("announce-effect-activation");
      if (decision?.kind !== "announce-effect-activation") throw new Error("Expected activation");
      expect(decision.mayDecline === true).toBe(entry.optional);
      const restored = new GrandArchiveMatchRuntime(
        f.program,
        restoreGrandArchiveMatchSnapshot(
          f.program,
          JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(f.runtime.state))),
        ),
      );
      const before = restored.state;
      const result = restored.execute(
        {
          move: "answer-decision",
          decisionId: decision.id,
          stateVersion: decision.stateVersion,
          answer: false,
        },
        { playerId: f.p1 },
      );
      expect(result.ok).toBe(entry.optional);
      if (entry.optional) {
        expect(restored.state.decision).toBeNull();
        expect(restored.state.stack).toHaveLength(0);
        expect(restored.state.objects[f.targetId]!.zone).toBe(entry.zone);
      } else expect(restored.state).toEqual(before);
    });
});
