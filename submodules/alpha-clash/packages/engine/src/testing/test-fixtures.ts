import { hasCard, insightTrap, titan, warden } from "@tcg/alpha-clash-cards";
import type { AcCardDefinition, AcZone } from "@tcg/alpha-clash-types";
import { createInitialState, prepareOpeningHands, setsResourcesFaceDown } from "../state.ts";
import type { AcPhase, MatchState, PlayerId, RuntimeCard } from "../types.ts";
import { definitionIdOf, type CardRef } from "./card-ref.ts";

export const P1: PlayerId = "player-one";
export const P2: PlayerId = "player-two";

const RESOURCE_FILLER = insightTrap;
const DECK_PAD = insightTrap;
const DEFAULT_DECK_SIZE = 8;

export type FixtureCardState = {
  readonly card: AcCardDefinition;
  readonly ready?: boolean;
  readonly faceDown?: boolean;
  readonly enteredPlayOnTurn?: number;
  readonly setOnTurn?: number;
  readonly clashDamage?: number;
  readonly phaseDamage?: number;
  readonly counters?: Readonly<RuntimeCard["counters"]>;
};

export type FixtureCardEntry = AcCardDefinition | FixtureCardState;

export interface PlayerFixture {
  readonly contender?: AcCardDefinition;
  readonly health?: number;
  readonly hand?: readonly FixtureCardEntry[];
  /** Exact deck contents in top-first order. An array is exclusive (no pad). */
  readonly deck?: number | readonly FixtureCardEntry[];
  readonly clash?: readonly FixtureCardEntry[];
  readonly resource?: number | readonly FixtureCardEntry[];
  readonly accessory?: readonly FixtureCardEntry[];
  readonly clashground?: readonly FixtureCardEntry[];
  readonly oblivion?: readonly FixtureCardEntry[];
  readonly banished?: readonly FixtureCardEntry[];
}

export interface AcTestFixture {
  readonly id?: string;
  readonly seed?: number;
  readonly activePlayer?: PlayerId;
  readonly phase?: AcPhase;
  /** Run pre-draw Contender effects before the opening hands in a setup fixture. */
  readonly prepareOpeningHands?: boolean;
  readonly turnNumber?: number;
  readonly portalOpen?: boolean;
  readonly definitions?: readonly AcCardDefinition[];
  readonly playerOne?: PlayerFixture;
  readonly playerTwo?: PlayerFixture;
}

export interface SpecPlayerConfig {
  readonly contender?: AcCardDefinition;
  readonly deck?: readonly AcCardDefinition[];
  readonly hand?: readonly AcCardDefinition[];
}

export interface SpecMatchOptions {
  readonly id?: string;
  readonly seed?: number;
  readonly p1?: SpecPlayerConfig;
  readonly p2?: SpecPlayerConfig;
  readonly validateDeck?: boolean;
}

const PLAY_ZONES = [
  "clash",
  "accessory",
  "clashground",
  "hand",
  "oblivion",
  "banished",
] as const satisfies readonly AcZone[];

function isFixtureCardState(entry: FixtureCardEntry): entry is FixtureCardState {
  return typeof entry === "object" && "card" in entry && !("instanceId" in entry);
}

export function cardOf(entry: FixtureCardEntry): AcCardDefinition {
  return isFixtureCardState(entry) ? entry.card : entry;
}

function fixtureStateOf(entry: FixtureCardEntry): FixtureCardState | undefined {
  return isFixtureCardState(entry) ? entry : undefined;
}

function numbered(count: number, filler: AcCardDefinition): AcCardDefinition[] {
  return Array.from({ length: count }, () => filler);
}

function collectRequested(player: PlayerFixture): FixtureCardEntry[] {
  const entries: FixtureCardEntry[] = [];
  for (const zone of PLAY_ZONES) {
    entries.push(...(player[zone] ?? []));
  }
  if (typeof player.resource === "number") {
    entries.push(...numbered(player.resource, RESOURCE_FILLER));
  } else {
    entries.push(...(player.resource ?? []));
  }
  if (typeof player.deck === "number") {
    entries.push(...numbered(player.deck, DECK_PAD));
  } else if (player.deck) {
    entries.push(...player.deck);
  }
  return entries;
}

function createRuntimeCard(
  definition: AcCardDefinition,
  owner: PlayerId,
  zone: RuntimeCard["zone"],
  index: number,
): RuntimeCard {
  return {
    instanceId: `${owner}-${index}`,
    definitionId: definition.id,
    owner,
    controller: owner,
    zone,
    ready: true,
    faceDown: false,
    clashDamage: 0,
    phaseDamage: 0,
    temporaryMods: [],
    necroticMarked: false,
    counters: {},
  };
}

function applyEntry(card: RuntimeCard, entry: FixtureCardEntry, zone: RuntimeCard["zone"]): void {
  const extras = fixtureStateOf(entry);
  card.zone = zone;
  card.faceDown = extras?.faceDown ?? false;
  card.ready = extras?.ready ?? true;
  if (extras?.clashDamage !== undefined) card.clashDamage = extras.clashDamage;
  if (extras?.phaseDamage !== undefined) card.phaseDamage = extras.phaseDamage;
  if (extras?.counters) card.counters = { ...extras.counters };
  if (zone === "clash") {
    card.enteredPlayOnTurn = extras?.enteredPlayOnTurn;
  }
  if (zone === "accessory" && card.faceDown) {
    card.setOnTurn = extras?.setOnTurn;
  }
}

function takeMatching(pool: RuntimeCard[], definition: AcCardDefinition): RuntimeCard | undefined {
  const index = pool.findIndex((card) => card.definitionId === definition.id);
  if (index === -1) return undefined;
  const [card] = pool.splice(index, 1);
  return card;
}

function arrangePlayer(
  state: MatchState,
  playerId: PlayerId,
  player: PlayerFixture,
  extraDefinitions: ReadonlyMap<string, AcCardDefinition>,
  turnNumber: number,
): void {
  const pool = Object.values(state.cards).filter(
    (card) => card.owner === playerId && card.zone !== "contender",
  );

  const place = (
    entries: readonly FixtureCardEntry[],
    zone: RuntimeCard["zone"],
  ): RuntimeCard[] => {
    const placed: RuntimeCard[] = [];
    for (const entry of entries) {
      const definition = cardOf(entry);
      let card = takeMatching(pool, definition);
      if (!card) {
        const extra = extraDefinitions.get(definition.id);
        if (!extra && !hasCard(definition.id)) {
          throw new Error(`Fixture card ${definition.name} is not in the catalog or definitions.`);
        }
        card = createRuntimeCard(extra ?? definition, playerId, zone, state.nextInstanceNumber++);
        state.cards[card.instanceId] = card;
      }
      applyEntry(card, entry, zone);
      if (zone === "resource" && fixtureStateOf(entry)?.faceDown === undefined)
        card.faceDown = setsResourcesFaceDown(state, playerId);
      if (zone === "accessory" && card.faceDown && card.setOnTurn === undefined) {
        card.setOnTurn = Math.max(1, turnNumber - 1);
      }
      placed.push(card);
    }
    return placed;
  };

  let placedOblivion: RuntimeCard[] = [];
  for (const zone of PLAY_ZONES) {
    const placed = place(player[zone] ?? [], zone);
    if (zone === "oblivion") placedOblivion = placed;
  }

  if (typeof player.resource === "number") {
    place(numbered(player.resource, RESOURCE_FILLER), "resource");
  } else {
    place(player.resource ?? [], "resource");
  }

  const exclusiveDeck = player.deck !== undefined;
  let placedDeck: RuntimeCard[] = [];
  if (typeof player.deck === "number") {
    placedDeck = place(numbered(player.deck, DECK_PAD), "deck");
  } else if (player.deck) {
    placedDeck = place(player.deck, "deck");
  }

  for (const leftover of pool) {
    leftover.zone = exclusiveDeck ? "oblivion" : "deck";
  }

  if (!exclusiveDeck) {
    const deckCards = Object.values(state.cards).filter(
      (card) => card.owner === playerId && card.zone === "deck",
    );
    for (let i = deckCards.length; i < DEFAULT_DECK_SIZE; i += 1) {
      const card = createRuntimeCard(DECK_PAD, playerId, "deck", state.nextInstanceNumber++);
      state.cards[card.instanceId] = card;
    }
  }

  if (exclusiveDeck) {
    state.deckOrder[playerId] = placedDeck.map((card) => card.instanceId);
  } else {
    state.deckOrder[playerId] = Object.values(state.cards)
      .filter((card) => card.owner === playerId && card.zone === "deck")
      .map((card) => card.instanceId);
  }

  const placedIds = placedOblivion.map((card) => card.instanceId);
  state.oblivionOrder[playerId] = [
    ...placedIds,
    ...Object.values(state.cards)
      .filter(
        (card) =>
          card.owner === playerId &&
          card.zone === "oblivion" &&
          !placedIds.includes(card.instanceId),
      )
      .map((card) => card.instanceId),
  ];

  if (player.health !== undefined) {
    state.players[playerId].health = player.health;
  }
}

/**
 * Started-match fixture. Unspecified fields default to a playable Primary
 * Phase on turn 3: preview Contenders, empty zones, numeric resources as
 * ready fillers.
 */
export function createFixtureState(fixture: AcTestFixture = {}): MatchState {
  const playerOne = fixture.playerOne ?? {};
  const playerTwo = fixture.playerTwo ?? {};
  const extraDefinitions = new Map(
    (fixture.definitions ?? []).map((definition) => [definition.id, definition]),
  );

  const requestedOne = collectRequested(playerOne);
  const requestedTwo = collectRequested(playerTwo);

  const deckIdsOf = (entries: readonly FixtureCardEntry[]): string[] => {
    const ids: string[] = [];
    for (const entry of entries) {
      const definition = cardOf(entry);
      if (hasCard(definition.id)) ids.push(definition.id);
    }
    while (ids.length < 8) ids.push(DECK_PAD.id);
    return ids;
  };

  const state = createInitialState({
    id: fixture.id ?? "ac-test-match",
    seed: fixture.seed ?? 1,
    validateDeck: false,
    firstPlayer: fixture.activePlayer ?? P1,
    players: {
      "player-one": {
        name: "Alice",
        deck: {
          contenderId: titan.id,
          deckIds: deckIdsOf(requestedOne),
        },
      },
      "player-two": {
        name: "Bob",
        deck: {
          contenderId: warden.id,
          deckIds: deckIdsOf(requestedTwo),
        },
      },
    },
  });

  for (const definition of extraDefinitions.values()) {
    state.definitions[definition.id] = definition;
  }
  applyContenderOverride(state, P1, playerOne.contender, extraDefinitions);
  applyContenderOverride(state, P2, playerTwo.contender, extraDefinitions);

  const turnNumber = fixture.turnNumber ?? 3;
  const activePlayer = fixture.activePlayer ?? P1;
  arrangePlayer(state, P1, playerOne, extraDefinitions, turnNumber);
  arrangePlayer(state, P2, playerTwo, extraDefinitions, turnNumber);

  state.phase = fixture.phase ?? { name: "primary" };
  state.turnNumber = turnNumber;
  state.activePlayer = activePlayer;
  state.portalOpen = fixture.portalOpen ?? false;
  state.players[P1].turnsTaken = Math.ceil(turnNumber / 2);
  state.players[P2].turnsTaken = Math.floor(turnNumber / 2);
  const started = state.phase.name !== "setup";
  state.players[P1].hasMulliganed = started;
  state.players[P2].hasMulliganed = started;
  state.mulliganDeclarations = started ? { [P1]: true, [P2]: true } : {};
  state.mulligansResolved = started;
  if (fixture.prepareOpeningHands) {
    if (started || Object.values(state.cards).some((c) => c.zone === "hand"))
      throw Error("Opening hands need setup and empty hands");
    prepareOpeningHands(state);
  }
  return state;
}

export function stackHand(state: MatchState, playerId: PlayerId, cards: readonly CardRef[]): void {
  const defIds = cards.map(definitionIdOf);
  const pool = Object.values(state.cards).filter(
    (instance) =>
      instance.owner === playerId && (instance.zone === "hand" || instance.zone === "deck"),
  );
  const chosen: RuntimeCard[] = [];
  for (const defId of defIds) {
    const found = pool.find(
      (instance) => instance.definitionId === defId && !chosen.includes(instance),
    );
    if (!found) {
      throw new Error(`stackHand: no available copy of ${defId} for ${playerId}`);
    }
    chosen.push(found);
  }
  const rest = pool.filter((instance) => !chosen.includes(instance));
  for (const instance of chosen) instance.zone = "hand";
  for (const instance of rest) instance.zone = "deck";
  state.deckOrder[playerId] = rest.map((instance) => instance.instanceId);
}

function applyContenderOverride(
  state: MatchState,
  playerId: PlayerId,
  contender: AcCardDefinition | undefined,
  extraDefinitions: ReadonlyMap<string, AcCardDefinition>,
): void {
  if (!contender) return;
  const definition = extraDefinitions.get(contender.id) ?? contender;
  state.definitions[definition.id] = definition;
  const player = state.players[playerId];
  const current = state.cards[player.contenderId];
  state.cards[player.contenderId] = { ...current, definitionId: definition.id };
  if (definition.cardType === "contender") {
    state.players[playerId] = {
      ...player,
      maxHealth: definition.health,
      health: definition.health,
    };
  }
}
