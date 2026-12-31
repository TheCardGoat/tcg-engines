import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAnyCard,
  GrandArchiveZone,
} from "@tcg/grand-archive-types";
import { grandArchivePlayerId } from "../game/identity.ts";
import type { GrandArchiveCardInstance, GrandArchiveMatchState } from "../game/model.ts";
import { GrandArchiveTransactionKernel } from "../kernel/kernel.ts";
import {
  createGrandArchiveMatchProgram,
  type GrandArchiveMatchProgram,
} from "../kernel/match-program.ts";
import {
  createGrandArchiveMatchInitialState,
  type GrandArchiveDeckEntry,
} from "../procedures/game-flow/initialize.ts";
import { GrandArchiveMatchRuntime } from "../procedures/game-flow/runtime.ts";

export type GrandArchiveTestCardDefinition = GrandArchiveAnyCard<GrandArchiveAbilityDefinition>;

export const GRAND_ARCHIVE_TEST_FIXTURE_ZONES = [
  "main-deck",
  "material-deck",
  "song-deck",
  "hand",
  "memory",
  "graveyard",
  "banishment",
  "field",
] as const satisfies readonly GrandArchiveZone[];

export type GrandArchiveTestFixtureZone = (typeof GRAND_ARCHIVE_TEST_FIXTURE_ZONES)[number];

export interface GrandArchiveTestPlayerFixture {
  readonly id?: string;
  readonly name?: string;
  readonly champion: GrandArchiveTestCardDefinition;
  /** Additional champion faces, ordered from the first level above the starter to the active face. */
  readonly lineage?: readonly GrandArchiveTestCardDefinition[];
  /** Defaults to true so ordinary card tests are not constrained by the first-turn attack rule. */
  readonly hasTakenFirstTurn?: boolean;
  /** Keep the supplied main-deck list in top-to-bottom order after arranging other zones. */
  readonly preserveMainDeckOrder?: boolean;
  readonly zones?: Readonly<
    Partial<Record<GrandArchiveTestFixtureZone, readonly GrandArchiveTestCardDefinition[]>>
  >;
}

interface GrandArchiveTestCommonFixture {
  /** Only phases whose production invariants can be constructed without an active procedure. */
  readonly phase?: "main" | "materialize";
  readonly randomSeed?: number;
  /**
   * Runs the production Standard pre-game workflow before arranging requested
   * non-deck zones. Use this for starting-champion On Enter tests.
   */
  readonly pregame?: "skip" | "resolve";
  /** Extra generated objects that effects may create but which do not begin in a player's deck. */
  readonly definitions?: readonly GrandArchiveTestCardDefinition[];
}

export interface GrandArchiveTestPantheonPlayer extends GrandArchiveTestPlayerFixture {
  readonly lesserBoon: GrandArchiveTestCardDefinition;
  readonly greaterBoon: GrandArchiveTestCardDefinition;
  readonly barrier: GrandArchiveTestCardDefinition;
}

export interface GrandArchiveTestFixture extends GrandArchiveTestCommonFixture {
  readonly mode?: "standard";
  readonly playerOne: GrandArchiveTestPlayerFixture;
  readonly playerTwo: GrandArchiveTestPlayerFixture;
  readonly firstPlayer?: "playerOne" | "playerTwo";
}
export interface GrandArchivePantheonFixture extends GrandArchiveTestCommonFixture {
  readonly mode: "pantheon";
  readonly playerOne: GrandArchiveTestPantheonPlayer;
  readonly playerTwo: GrandArchiveTestPantheonPlayer;
  readonly playerThree: GrandArchiveTestPantheonPlayer;
  readonly playerFour?: GrandArchiveTestPantheonPlayer;
  readonly firstPlayer?: "playerOne" | "playerTwo" | "playerThree" | "playerFour";
  /** Start First Boon matches with TestEngine.start and resolve the pregame choices explicitly. */
  readonly pregame?: "skip";
}

export interface GrandArchiveBuiltTestFixture {
  readonly program: GrandArchiveMatchProgram;
  readonly state: GrandArchiveMatchState;
}

function faceOf(card: GrandArchiveTestCardDefinition) {
  return card.layout.kind === "single-faced" ? card.layout.face : card.layout.defaultFace;
}

function startsInMaterialDeck(card: GrandArchiveTestCardDefinition): boolean {
  const face = faceOf(card);
  return face.typeLine.types.includes("CHAMPION") || face.typeLine.supertypes.includes("REGALIA");
}

function countDefinitions(
  cards: readonly GrandArchiveTestCardDefinition[],
): GrandArchiveDeckEntry[] {
  const counts = new Map<string, number>();
  for (const card of cards) counts.set(card.canonicalId, (counts.get(card.canonicalId) ?? 0) + 1);
  return [...counts.entries()].map(([definitionId, count]) => ({ definitionId, count }));
}

function fixtureCards(
  player: GrandArchiveTestPlayerFixture,
): readonly GrandArchiveTestCardDefinition[] {
  return [
    ...(player.lineage ?? []),
    ...GRAND_ARCHIVE_TEST_FIXTURE_ZONES.flatMap((zone) => player.zones?.[zone] ?? []),
  ];
}

function arrangeChampionLineage(
  state: GrandArchiveMatchState,
  player: GrandArchiveTestPlayerFixture,
  defaultId: string,
): GrandArchiveMatchState {
  const playerId = grandArchivePlayerId(player.id ?? defaultId);
  let arranged = state;
  for (const level of player.lineage ?? []) {
    const championId = arranged.zones[playerId].field.find(
      (objectId) => arranged.objects[objectId]?.definitionId === player.champion.canonicalId,
    );
    const cardId = arranged.zones[playerId]["material-deck"].find(
      (objectId) => arranged.objects[objectId]?.definitionId === level.canonicalId,
    );
    if (!championId || !cardId) {
      throw new Error(`Could not arrange ${level.canonicalId} in ${playerId}'s champion lineage.`);
    }
    arranged = new GrandArchiveTransactionKernel().transact(arranged, [
      { type: "champion-leveled-up", championId, cardId },
    ]).state;
  }
  return arranged;
}

function startingDecks(player: GrandArchiveTestPlayerFixture): {
  readonly mainDeck: readonly GrandArchiveDeckEntry[];
  readonly materialDeck: readonly GrandArchiveDeckEntry[];
  readonly songDeck: readonly GrandArchiveDeckEntry[];
} {
  const cards = fixtureCards(player);
  return {
    mainDeck: countDefinitions(
      cards.filter(
        (card) =>
          !startsInMaterialDeck(card) && !faceOf(card).typeLine.supertypes.includes("UNLOCKABLE"),
      ),
    ),
    songDeck: countDefinitions(
      cards.filter((card) => faceOf(card).typeLine.supertypes.includes("UNLOCKABLE")),
    ),
    materialDeck: countDefinitions([
      player.champion,
      ...cards.filter((card) => startsInMaterialDeck(card)),
    ]),
  };
}

function setupPlayer(player: GrandArchiveTestPlayerFixture, id: string) {
  return {
    id: player.id ?? id,
    name: player.name ?? player.id ?? id,
    ...startingDecks(player),
    startingChampionDefinitionId: player.champion.canonicalId,
  };
}

function setupPantheonPlayer(player: GrandArchiveTestPantheonPlayer, id: string) {
  return {
    ...setupPlayer(player, id),
    pantheon: {
      lesserBoonDefinitionId: player.lesserBoon.canonicalId,
      greaterBoonDefinitionId: player.greaterBoon.canonicalId,
      barrierDefinitionId: player.barrier.canonicalId,
    },
  };
}

function arrangePlayerZones(
  state: GrandArchiveMatchState,
  player: GrandArchiveTestPlayerFixture,
  defaultId: string,
): GrandArchiveMatchState {
  const playerId = grandArchivePlayerId(player.id ?? defaultId);
  // Fixture transactions move only the selected object. Index each unclaimed
  // copy once, preserving the original tie-break order inside each zone.
  const fixtureZones: ReadonlySet<GrandArchiveZone> = new Set(GRAND_ARCHIVE_TEST_FIXTURE_ZONES);
  const copies = new Map<
    string,
    {
      all: Set<GrandArchiveCardInstance>;
      byZone: Map<GrandArchiveZone, Set<GrandArchiveCardInstance>>;
    }
  >();
  for (const object of Object.values(state.objects)) {
    if (object.ownerId !== playerId || !fixtureZones.has(object.zone)) continue;
    let group = copies.get(object.definitionId);
    if (!group) {
      group = { all: new Set(), byZone: new Map() };
      copies.set(object.definitionId, group);
    }
    group.all.add(object);
    let zone = group.byZone.get(object.zone);
    if (!zone) {
      zone = new Set();
      group.byZone.set(object.zone, zone);
    }
    zone.add(object);
  }
  let arranged = state;
  for (const zone of GRAND_ARCHIVE_TEST_FIXTURE_ZONES) {
    if (zone === "main-deck" || zone === "material-deck" || zone === "song-deck") continue;
    for (const card of player.zones?.[zone] ?? []) {
      const preferredOrigin = startsInMaterialDeck(card) ? "material-deck" : "main-deck";
      const group = copies.get(card.canonicalId);
      const currentObject: GrandArchiveCardInstance | undefined =
        group?.byZone.get(zone)?.values().next().value ??
        group?.byZone.get(preferredOrigin)?.values().next().value ??
        group?.all.values().next().value;
      if (!currentObject || !group) {
        throw new Error(`Could not arrange ${card.canonicalId} for ${playerId} in ${zone}.`);
      }
      group.byZone.get(currentObject.zone)?.delete(currentObject);
      group.all.delete(currentObject);
      if (currentObject.zone === zone) continue;
      const objectId = currentObject.id;
      arranged = new GrandArchiveTransactionKernel().transact(arranged, [
        { type: "object-moved", objectId, from: currentObject.zone, to: zone },
      ]).state;
      const durability = faceOf(card).stats.durability;
      if (zone === "field" && durability !== undefined && durability > 0) {
        arranged = new GrandArchiveTransactionKernel().transact(arranged, [
          { type: "counter-changed", objectId, counter: "durability", delta: durability },
        ]).state;
      }
    }
  }
  if (player.preserveMainDeckOrder) {
    const available = [...arranged.zones[playerId]["main-deck"]];
    const ordered = (player.zones?.["main-deck"] ?? []).map((card) => {
      const index = available.findIndex(
        (id) => arranged.objects[id]?.definitionId === card.canonicalId,
      );
      if (index < 0) throw new Error(`Could not order ${card.canonicalId} in ${playerId}'s deck.`);
      return available.splice(index, 1)[0]!;
    });
    if (available.length) throw new Error("Ordered fixture deck contains unspecified cards");
    arranged = new GrandArchiveTransactionKernel().transact(arranged, [
      {
        type: "zone-reordered",
        playerId,
        zone: "main-deck",
        objectIds: ordered,
        cause: { kind: "rule", rule: "test-fixture-deck-order" },
      },
    ]).state;
  }
  return arranged;
}

/** Build a compact fixture over production Standard or Pantheon state. */
export function buildGrandArchiveTestFixture(
  fixture: GrandArchiveTestFixture | GrandArchivePantheonFixture,
): GrandArchiveBuiltTestFixture {
  const match =
    fixture.mode === "pantheon"
      ? {
          mode: "pantheon" as const,
          players: [
            setupPantheonPlayer(fixture.playerOne, "player-one"),
            setupPantheonPlayer(fixture.playerTwo, "player-two"),
            setupPantheonPlayer(fixture.playerThree, "player-three"),
            ...(fixture.playerFour
              ? ([setupPantheonPlayer(fixture.playerFour, "player-four")] as const)
              : ([] as const)),
          ] as const,
        }
      : {
          mode: "standard" as const,
          players: [
            setupPlayer(fixture.playerOne, "player-one"),
            setupPlayer(fixture.playerTwo, "player-two"),
          ] as const,
        };
  if (new Set(match.players.map((player) => player.id)).size !== match.players.length)
    throw new Error("Grand Archive fixture players must be distinct.");
  const pantheon =
    fixture.mode === "pantheon"
      ? [
          fixture.playerOne,
          fixture.playerTwo,
          fixture.playerThree,
          ...(fixture.playerFour ? [fixture.playerFour] : []),
        ]
      : undefined;
  const players = pantheon ?? [fixture.playerOne, fixture.playerTwo];
  const definitions = [
    ...players.flatMap((player) => [player.champion, ...fixtureCards(player)]),
    ...(pantheon?.flatMap((player) => [player.lesserBoon, player.greaterBoon, player.barrier]) ??
      []),
    ...(fixture.definitions ?? []),
  ];
  const program = createGrandArchiveMatchProgram([
    ...new Map(definitions.map((card) => [card.canonicalId, card])).values(),
  ]);
  const firstIndex = ["playerOne", "playerTwo", "playerThree", "playerFour"].indexOf(
    fixture.firstPlayer ?? "playerOne",
  );
  const firstPlayerId = match.players[firstIndex]?.id;
  if (!firstPlayerId) throw new Error("Grand Archive fixture first player is not seated.");
  let state = createGrandArchiveMatchInitialState(
    program,
    {
      ...match,
      firstPlayerId,
      randomSeed: fixture.randomSeed ?? 1,
    },
    { validateDeckConstruction: false, skipPregameForTests: fixture.pregame !== "resolve" },
  );
  if (fixture.mode === "pantheon") {
    // The test initializer deals one card to the first player in Pantheon.
    // Return it to the pool before arranging the explicitly requested zones.
    const [openingDraw] = state.zones[grandArchivePlayerId(firstPlayerId)].hand;
    if (openingDraw)
      state = new GrandArchiveTransactionKernel().transact(state, [
        { type: "object-moved", objectId: openingDraw, from: "hand", to: "main-deck" },
      ]).state;
  }
  if (fixture.pregame === "resolve") {
    const runtime = new GrandArchiveMatchRuntime(program, state);
    for (const playerId of state.pregame?.stage === "pre-shuffle"
      ? [...state.turnOrder, ...state.turnOrder]
      : state.turnOrder) {
      const transition = runtime.execute(
        { move: "complete-pregame-actions" },
        { playerId, expectedStateVersion: runtime.state.stateVersion },
      );
      if (!transition.ok) {
        throw new Error(
          `Could not resolve Grand Archive pre-game actions for ${playerId}: ${transition.diagnostic?.cause ?? transition.message}`,
        );
      }
    }
    state = runtime.state;
  }
  for (const [index, player] of players.entries())
    state = arrangePlayerZones(state, player, match.players[index]!.id);
  for (const [index, player] of players.entries())
    state = arrangeChampionLineage(state, player, match.players[index]!.id);
  state = {
    ...state,
    players: Object.fromEntries(
      match.players.map(({ id }, index) => [
        id,
        {
          ...state.players[grandArchivePlayerId(id)]!,
          hasTakenFirstTurn: players[index]!.hasTakenFirstTurn ?? true,
        },
      ]),
    ),
  };
  if (fixture.phase && fixture.phase !== state.turn.phase) {
    const isMaterialize = fixture.phase === "materialize";
    state = {
      ...state,
      turn: {
        ...state.turn,
        phase: fixture.phase,
        materializeKind: isMaterialize ? "regular" : null,
        materializeChoicePending: isMaterialize,
      },
      opportunity: isMaterialize
        ? null
        : state.opportunity
          ? { ...state.opportunity, reason: "phase-begin", passedPlayerIds: [] }
          : state.opportunity,
    };
  }
  return { program, state };
}
