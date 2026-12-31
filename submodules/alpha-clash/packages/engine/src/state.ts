import { matchesAffiliation } from "@tcg/alpha-clash-types";
import { constructedName, constructedPolicy } from "./constructed.ts";
import { matchesCharacterName } from "./character-names.ts";
import {
  evaluateAmount,
  executeEffects,
  fireTriggers,
  resolveEffectTargets,
  matchesCardSelector,
  resolveZoneReturns,
} from "./effects.ts";
import { allCards, getCard } from "@tcg/alpha-clash-cards";
import type {
  AcTarget,
  AcAffiliation,
  AcAbility,
  AcCardDefinition,
  AcCardType,
  AcContenderCard,
  AcComparison,
  AcCondition,
  AcKeyword,
  AcStatAmount,
  AcCountAmount,
  AcDamageDealtAmount,
  AcNumberedKeyword,
  AcTokenSpec,
  AcZone,
} from "@tcg/alpha-clash-types";
import {
  type AcWinReason,
  type EffectContext,
  opponentOf,
  type MatchState,
  type PlayerId,
  type RuntimeCard,
  type RuntimePlayer,
  type TempMod,
} from "./types.ts";

export interface DeckConfig {
  readonly contenderId: string;
  readonly deckIds: readonly string[];
  readonly sideboardIds?: readonly string[];
}

export interface CreateMatchOptions {
  readonly id: string;
  readonly seed?: number;
  readonly firstPlayer?: PlayerId;
  readonly players: Record<PlayerId, { readonly name: string; readonly deck: DeckConfig }>;
  /**
   * Enforce constructed deck legality (rule 100.2a (v8.0): 50-60, max four
   * copies, max four Clash Buffs, one Unrivaled, one Contender).
   * Fixture tests may disable this for tiny decks.
   */
  readonly validateDeck?: boolean;
  /** First calendar day of an official event (YYYY-MM-DD), shared by both seats. */
  readonly eventStartDate?: string;
}

const STARTING_HAND_SIZE = 8;
const MAX_COPIES = 4;
const MAX_CLASH_BUFFS = 4;
/** Rule 100.2a (Comprehensive Rulebook v8.0): Main Deck of 50-60 plus one Contender. */
const MIN_MAIN_DECK = 50;
const MAX_MAIN_DECK = 60;

/** Deterministic mulberry32 PRNG; state lives on the match for reproducibility. */
export function random(state: MatchState): number {
  state.rngState = (state.rngState + 0x6d2b79f5) | 0;
  let t = state.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function shuffleInPlace(state: MatchState, ids: string[]): void {
  for (const id of ids) {
    const card = state.cards[id];
    if (card?.zone === "deck") card.revealVersion = (card.revealVersion ?? 0) + 1;
  }
  for (let i = ids.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random(state) * (i + 1));
    const tmp = ids[i];
    ids[i] = ids[j];
    ids[j] = tmp;
  }
}

/**
 * Keyword abilities printed on a card. Keywords live on Clash cards and on
 * the Accessory variants that grant keyword abilities (a Relic's
 * Safeguard/Unrivaled line), and Actions with printed deck keywords.
 */
function cardKeywords(definition: AcCardDefinition): readonly AcKeyword[] {
  return "keywords" in definition ? (definition.keywords ?? []) : [];
}

export function validateDeck(deck: DeckConfig, eventStartDate?: string): string | null {
  return validateDeckForCatalog(deck, getCard, eventStartDate);
}

/** Allow an isolated review catalog to exercise the exact construction checks.
 * createInitialState always uses the published catalog. */
export function validateDeckForCatalog(
  deck: DeckConfig,
  lookup: (id: string) => AcCardDefinition,
  eventStartDate?: string,
): string | null {
  const policy = constructedPolicy(eventStartDate);
  if (typeof policy === "string") return policy;
  if (deck.deckIds.length < MIN_MAIN_DECK || deck.deckIds.length > MAX_MAIN_DECK) {
    return `Main Deck must contain ${MIN_MAIN_DECK}-${MAX_MAIN_DECK} cards (rule 100.2a); got ${deck.deckIds.length}.`;
  }
  if ((deck.sideboardIds?.length ?? 0) > 15)
    return "Sideboard may contain at most 15 cards (rule 100.4a).";
  const contender = lookup(deck.contenderId);
  if (contender.cardType !== "contender") return "The declared Contender must be a Contender card.";
  const faces = [contender, ...(contender.otherFaceId ? [lookup(contender.otherFaceId)] : [])];
  const names = new Map<string, number>();
  const outsideAffinity = new Set<string>();
  let clashBuffs = 0;
  let unrivaled = 0;
  const rivaledNames = new Set<string>();
  for (const definitionId of [...deck.deckIds, ...(deck.sideboardIds ?? [])]) {
    const definition = lookup(definitionId);
    const name = constructedName(definition.name);
    if (policy.banned.has(name)) return `"${definition.name}" is banned in constructed play.`;
    if (definition.cardType === "contender") {
      return `Contender "${definition.name}" can't be in the Main Deck or Sideboard; the deck config names it separately (rule 100.2a).`;
    }
    for (const restriction of [
      ...(definition.deckRestrictions ?? []),
      ...(policy.restrictions.get(name) ?? []),
    ]) {
      const matches = faces.some(
        (face) =>
          restriction.colors?.some((color) => face.colors.includes(color)) ||
          restriction.planets?.some(
            (planet) => face.planet?.toLowerCase() === planet.toLowerCase(),
          ) ||
          restriction.characterNames?.some((name) => matchesCharacterName(face, name)) ||
          restriction.names?.some((name) => face.name.toLowerCase().includes(name.toLowerCase())) ||
          restriction.affiliations?.some((affiliation) =>
            matchesAffiliation(face, [affiliation]),
          ) ||
          restriction.symbols?.some((symbol) => face.symbols?.includes(symbol)),
      );
      if (!matches)
        return `The Contender does not satisfy the deck-building restriction of "${definition.name}" (100.2g).`;
    }
    names.set(name, (names.get(name) ?? 0) + 1);
    if (contender.affinity === "colorless" && definition.colors.length) outsideAffinity.add(name);
    if (definition.cardType === "action" && definition.subtype === "clash-buff") {
      clashBuffs += 1;
    }
    if (cardKeywords(definition).includes("unrivaled")) {
      unrivaled += 1;
    }
    if (cardKeywords(definition).includes("rivaled")) {
      rivaledNames.add(definition.name);
    }
  }
  for (const [name, count] of names) {
    if (count > 1 && outsideAffinity.has(name))
      return `Affinity allows one copy of "${name}" across the Main Deck and Sideboard (704.33).`;
    const limit = policy.limits.get(name);
    if (limit !== undefined && count > limit) {
      return "Deck may contain at most " + limit + ' of "' + name + '" under the seasonal list.';
    }
    if (count > MAX_COPIES) {
      return `Deck may contain at most ${MAX_COPIES} copies of "${name}" (rule 100.4a).`;
    }
  }
  if (clashBuffs > MAX_CLASH_BUFFS) {
    return `Deck may contain at most ${MAX_CLASH_BUFFS} Clash Buffs (rule 306.4).`;
  }
  if (unrivaled > 1) {
    return `Only one card with Unrivaled is allowed per deck (rule 704.15b).`;
  }
  // Rules 704.15b.2/704.25b.2 - Unrivaled and Rivaled cards can't share a deck.
  if (unrivaled > 0 && rivaledNames.size > 0) {
    return `A deck may not include both Unrivaled and Rivaled cards (rules 704.15b, 704.25b).`;
  }
  return null;
}

function createRuntimeCard(
  definition: AcCardDefinition,
  owner: PlayerId,
  zone: AcZone,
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

/** Resolve a declared starting face without changing the permanent or firing a flip. */
export function startingContenderDefinition(
  definitions: Readonly<Record<string, AcCardDefinition>>,
  definitionId: string,
): AcContenderCard {
  const contender = definitions[definitionId];
  if (!contender || contender.cardType !== "contender") {
    throw new Error(`Deck contender "${definitionId}" is not a Contender card.`);
  }
  if (!contender.startingFaceId || contender.startingFaceId === contender.id) return contender;
  const starting = definitions[contender.startingFaceId];
  if (
    !starting ||
    starting.cardType !== "contender" ||
    contender.otherFaceId !== starting.id ||
    starting.otherFaceId !== contender.id ||
    (starting.startingFaceId !== undefined && starting.startingFaceId !== starting.id)
  ) {
    throw new Error(`Contender "${definitionId}" has an invalid starting face.`);
  }
  return starting;
}

function createPlayer(id: PlayerId, name: string, contender: AcContenderCard): RuntimePlayer {
  return {
    id,
    name,
    contenderId: "",
    maxHealth: contender.health,
    health: contender.health,
    hasMulliganed: false,
    turnsTaken: 0,
  };
}

export function createInitialState(options: CreateMatchOptions): MatchState {
  const definitions = Object.fromEntries(allCards().map((card) => [card.id, card])) as Record<
    string,
    AcCardDefinition
  >;

  for (const playerId of ["player-one", "player-two"] as const) {
    if (options.validateDeck !== false) {
      const error = validateDeck(options.players[playerId].deck, options.eventStartDate);
      if (error) throw new Error(`${playerId}: ${error}`);
    }
  }

  const cards: Record<string, RuntimeCard> = {};
  const deckOrder: Record<PlayerId, string[]> = {
    "player-one": [],
    "player-two": [],
  };
  const players = {} as Record<PlayerId, RuntimePlayer>;
  let nextInstanceNumber = 1;

  for (const playerId of ["player-one", "player-two"] as const) {
    const deck = options.players[playerId].deck;
    const starting = startingContenderDefinition(definitions, getCard(deck.contenderId).id);
    players[playerId] = createPlayer(playerId, options.players[playerId].name, starting);
    const contender = createRuntimeCard(starting, playerId, "contender", nextInstanceNumber++);
    cards[contender.instanceId] = contender;
    players[playerId].contenderId = contender.instanceId;
    for (const definitionId of deck.deckIds) {
      const card = createRuntimeCard(getCard(definitionId), playerId, "deck", nextInstanceNumber++);
      cards[card.instanceId] = card;
      deckOrder[playerId].push(card.instanceId);
    }
  }

  const state: MatchState = {
    mulliganDeclarations: {},
    mulliganSelections: {},
    mulligansResolved: false,
    clashgroundPlaysForbidden: false,
    clashgroundPlayLocks: [],
    retiredTokens: {},
    playPermissions: [],
    pendingTurnStart: false,
    pendingExpansionDraw: false,
    pendingBanished: [],
    pendingZoneReturns: [],
    pendingBanishedSnapshots: {},
    pendingDefeats: [],
    placedTriggerCount: 0,
    banishedThisTurn: { "player-one": 0, "player-two": 0 },
    id: options.id,
    cards,
    definitions,
    players,
    deckOrder,
    oblivionOrder: { "player-one": [], "player-two": [] },
    activePlayer: options.firstPlayer ?? "player-one",
    turnNumber: 0,
    phase: { name: "setup" },
    clash: null,
    standby: [],
    responseWindow: null,
    pendingChoices: [],
    portalOpen: false,
    moveLog: [],
    oncePerTurnUsed: {},
    sharedDamageBarriers: [],
    buffedTargetsThisTurn: {},
    pendingTriggers: [],
    extraTurns: [],
    manifestedThisTurn: { "player-one": false, "player-two": false },
    healthGainedThisTurn: { "player-one": 0, "player-two": 0 },
    healthLostThisTurn: { "player-one": 0, "player-two": 0 },
    basicActionsPlayedThisTurn: { "player-one": 0, "player-two": 0 },
    nonRelicAccessoriesPlayedOrSetThisTurn: { "player-one": 0, "player-two": 0 },
    harbingerTokenClashHitsThisTurn: { "player-one": 0, "player-two": 0 },
    tokenCreationEventsThisTurn: { "player-one": {}, "player-two": {} },
    cardsPlayedThisTurn: { "player-one": {}, "player-two": {} },
    cardsPlayedByNameThisTurn: { "player-one": {}, "player-two": {} },
    cardsPlayedBySubtypeThisTurn: { "player-one": {}, "player-two": {} },
    discardedThisTurn: { "player-one": 0, "player-two": 0 },
    drawnThisTurn: { "player-one": 0, "player-two": 0 },
    discardedObjectsThisTurn: {},
    sentToOblivionThisTurn: { "player-one": 0, "player-two": 0 },
    clashReturnedToHandThisTurn: { "player-one": 0, "player-two": 0 },
    clashEnteredThisTurn: { "player-one": 0, "player-two": 0 },
    defeatedThisTurn: [],
    defeatedCountersThisTurn: [],
    attackedCardIdsThisTurn: [],
    attackDeclarationLimitByPlayer: {},
    attackedContenderThisTurn: { "player-one": false, "player-two": false },
    attacksDeclaredByPlayer: { "player-one": 0, "player-two": 0 },
    attackAttackerTypesByPlayer: { "player-one": [], "player-two": [] },
    damageDealtBySourceThisTurn: {},
    nonClashDamageDealtByPlayer: { "player-one": 0, "player-two": 0 },
    delayedClashDamageTriggers: [],
    delayedDefeatTriggers: [],
    endOfTurnBanishes: [],
    preventClashStatIncreases: { "player-one": false, "player-two": false },
    nextAttachReduction: { "player-one": undefined, "player-two": undefined },
    nextReduction: { "player-one": [], "player-two": [] },
    rngState: options.seed ?? 1,
    nextInstanceNumber,
    nextChoiceNumber: 1,
    nextLogNumber: 1,
    nextStandbyNumber: 1,
  };

  prepareOpeningHands(state);
  return state;
}

/** 103.3–5, AC2-074 FAC. A search may offer private choices, even to
 * both players. Neither hand exists until all searches have finished. */
export function prepareOpeningHands(state: MatchState): void {
  const hasSearch = Object.values(state.players).some((player) => {
    const face = getDefinition(state, player.contenderId);
    return face.cardType === "contender" && face.openingEffects?.length;
  });
  for (const id of ["player-one", "player-two"] as const) {
    shuffleInPlace(state, state.deckOrder[id]);
    if (!hasSearch) drawCards(state, id, STARTING_HAND_SIZE);
  }
  if (!hasSearch) return;
  state.openingQueue = [state.activePlayer, opponentOf(state.activePlayer)];
  continueOpeningHands(state);
}

export function continueOpeningHands(state: MatchState): void {
  while (
    state.openingQueue &&
    state.phase.name === "setup" &&
    !state.pendingChoices.length &&
    !state.pendingTriggers.length &&
    !state.standby.length
  ) {
    const playerId = state.openingQueue.shift();
    if (!playerId) {
      delete state.openingQueue;
      for (const player of [state.activePlayer, opponentOf(state.activePlayer)])
        drawCards(state, player, STARTING_HAND_SIZE);
      return;
    }
    const sourceId = state.players[playerId].contenderId;
    const face = getDefinition(state, sourceId);
    if (face.cardType === "contender" && face.openingEffects)
      executeEffects(face.openingEffects, { state, playerId, sourceId });
  }
}

export function logMove(
  state: MatchState,
  entry: Omit<MatchState["moveLog"][number], "sequence">,
): void {
  state.moveLog.push({ ...entry, sequence: state.nextLogNumber++ });
}

/** 119.2e / 704.32c. Only an explicit printed exception permits stacking. */
export function temperLimit(state: MatchState, cardId: string) {
  const card = state.cards[cardId] ?? state.retiredTokens[cardId];
  if (!card) return 1;
  const exception = abilitiesOf(getDefinition(state, cardId)).some(
    (a) => a.kind === "static" && a.unlimitedTemperCounters,
  );
  return exception && (!state.cards[cardId] || !isSuppressed(state, cardId)) ? Infinity : 1;
}

/** Migrate older snapshots whose authored Counter names used mixed case. */
export function normalizeNamedCounters(state: MatchState): void {
  const normalize = (counts: Record<string, number> | undefined, card?: RuntimeCard) => {
    if (!counts) return;
    for (const [kind, amount] of Object.entries(counts)) {
      const canonical = kind.toLowerCase();
      if (canonical === kind) continue;
      counts[canonical] = Math.min(
        canonical === "temper" && card ? temperLimit(state, card.instanceId) : Infinity,
        (counts[canonical] ?? 0) + amount,
      );
      delete counts[kind];
    }
  };
  for (const card of [...Object.values(state.cards), ...Object.values(state.retiredTokens)]) {
    normalize(card.counters, card);
    normalize(card.countersAtLeave, card);
    normalize(card.removeCountersAfterClash, card);
  }
  for (const counters of state.defeatedCountersThisTurn) normalize(counters);
}

export function getDefinition(state: MatchState, instanceId: string): AcCardDefinition {
  const card = state.cards[instanceId] ?? state.retiredTokens[instanceId];
  if (!card) throw new Error(`Missing runtime card: ${instanceId}`);
  return definitionForObject(state, card);
}

/** Leave triggers must see the departing object, including its type before detaching. */
export function definitionForObject(state: MatchState, card: RuntimeCard): AcCardDefinition {
  const definition = state.definitions[card.definitionId];
  if (!definition) throw new Error(`Missing card definition: ${card.definitionId}`);
  if (
    card.empoweredClash &&
    card.zone === "clash" &&
    definition.cardType === "accessory" &&
    definition.subtype === "relic"
  ) {
    return { ...definition, cardType: "clash", attack: 0, defense: 0 };
  }
  // Rule 703.23b/e. Keep the printed face immutable. A saved game only
  // needs the normal attachment relation to reconstruct the live type.
  if (definition.cardType === "clash" && card.zone === "clash" && card.attachedTo) {
    return {
      ...definition,
      cardType: "accessory",
      subtype: "weapon",
      counterTags: undefined,
      attachCost: {},
      effectAttachOnly: true,
    };
  }
  return definition;
}

/** Only Actions lack abilities; Accessories (Weapons, Relics) carry static effects (rules 305-310). */
export function abilitiesOf(definition: AcCardDefinition): readonly AcAbility[] {
  return definition.abilities ?? [];
}

/** Printed attack power; only combatants have one (rule 211). */
export function printedAttack(definition: AcCardDefinition): number {
  return definition.cardType === "contender" || definition.cardType === "clash"
    ? definition.attack
    : 0;
}

/** Printed defense power; only combatants have one (rule 211). */
export function printedDefense(definition: AcCardDefinition): number {
  return definition.cardType === "contender" || definition.cardType === "clash"
    ? definition.defense
    : 0;
}

/** Initial characteristics can be set by a live static (Darkness Overwhelming, 604.7). */
function initialStat(state: MatchState, cardId: string, property: "attack" | "defense"): number {
  let value =
    property === "attack"
      ? printedAttack(getDefinition(state, cardId))
      : printedDefense(getDefinition(state, cardId));
  for (const view of activeStaticAbilities(state)) {
    const setting = view.ability.setInitialStats;
    if (!setting || setting[property] === undefined) continue;
    const targets = resolveEffectTargets(state, setting.target, {
      state,
      playerId: view.source.controller,
      sourceId: view.source.instanceId,
    });
    if (targets.includes(cardId))
      value = statAmountValue(
        state,
        cardId,
        setting[property],
        state.cards[cardId],
        view.source.controller,
      );
  }
  return value;
}

export function initialAttack(state: MatchState, cardId: string): number {
  return initialStat(state, cardId, "attack");
}

export function initialDefense(state: MatchState, cardId: string): number {
  return initialStat(state, cardId, "defense");
}

export function clashStatIncreasesPrevented(state: MatchState, cardId: string): boolean {
  const card = state.cards[cardId];
  return (
    !!card &&
    getDefinition(state, cardId).cardType === "clash" &&
    state.preventClashStatIncreases[card.controller]
  );
}

export function getContender(state: MatchState, playerId: PlayerId): RuntimeCard {
  const contender = state.cards[state.players[playerId].contenderId];
  if (!contender) throw new Error(`Missing contender for ${playerId}`);
  return contender;
}

/** Rule 118.2 - cards are drawn one at a time; drawing from an empty deck loses (104.3c). */
export function drawCards(state: MatchState, playerId: PlayerId, amount: number): void {
  for (let i = 0; i < amount; i += 1) {
    if (state.phase.name === "complete") return;
    const cardId = state.deckOrder[playerId].shift();
    if (!cardId) {
      // 104.2f: simultaneous health defeat and failed draw favor the
      // player whose Contender still has health, regardless of draw order.
      const opponent = opponentOf(playerId);
      if (state.players[playerId].health > 0 && state.players[opponent].health <= 0)
        loseGame(state, opponent, "contenderDefeated");
      else loseGame(state, playerId, "decked");
      return;
    }
    moveCardToZone(state, cardId, "hand");
    if (state.turnNumber > 0) state.drawnThisTurn[playerId] += 1;
    logMove(state, {
      playerId,
      type: "effect.draw",
      message: `${state.players[playerId].name} draws a card.`,
      public: true,
    });
    fireTriggers(
      state,
      { event: "cardDrawn", sourceId: cardId, eventCardId: cardId },
      { state, playerId, sourceId: cardId },
    );
  }
}

export function loseGame(state: MatchState, loser: PlayerId, reason: AcWinReason): void {
  if (state.phase.name === "complete") return;
  state.phase = { name: "complete", winner: opponentOf(loser), reason };
  logMove(state, {
    playerId: loser,
    type: "framework.gameOver",
    message: `${state.players[loser].name} loses the game (${reason}).`,
    public: true,
  });
}

/** Card-effect subtype matching: Weapon effects include Contender Weapons (310.9). */
export function matchesSubtypes(
  definition: AcCardDefinition,
  subtypes: readonly string[],
): boolean {
  if (definition.cardType !== "accessory" && definition.cardType !== "action") return false;
  return (
    definition.additionalSubtypes?.some((type) => subtypes.includes(type)) ||
    subtypes.includes(definition.subtype) ||
    (definition.subtype === "contender-weapon" && subtypes.includes("weapon"))
  );
}

/** 304.10: a set card remains a Trap while face up awaiting its Ambush entry. */
function functionsAsSetTrap(state: MatchState, card: RuntimeCard): boolean {
  const definition = getDefinition(state, card.instanceId);
  return (
    card.zone === "accessory" &&
    (card.faceDown ||
      ("keywords" in definition && definition.keywords?.includes("ambush") === true))
  );
}
export function runtimeCardType(state: MatchState, card: RuntimeCard): AcCardType {
  return functionsAsSetTrap(state, card)
    ? "accessory"
    : getDefinition(state, card.instanceId).cardType;
}
export function runtimeMatchesTypes(
  state: MatchState,
  card: RuntimeCard,
  types: readonly AcCardType[],
): boolean {
  return (
    types.includes(runtimeCardType(state, card)) ||
    (!!card.empoweredClash && types.includes("accessory"))
  );
}

export function runtimeMatchesSubtypes(
  state: MatchState,
  card: RuntimeCard,
  subtypes: readonly string[],
): boolean {
  return functionsAsSetTrap(state, card)
    ? subtypes.includes("trap")
    : matchesSubtypes(
        card.empoweredClash
          ? state.definitions[card.definitionId]
          : getDefinition(state, card.instanceId),
        subtypes,
      );
}

export function hasAffiliationForEffect(
  state: MatchState,
  card: RuntimeCard,
  controller: PlayerId,
  affiliations: readonly AcAffiliation[],
): boolean {
  const face = definitionForObject(state, card);
  if (matchesAffiliation(face, affiliations)) return true;
  if (
    face.cardType !== "clash" ||
    card.controller === controller ||
    card.zone !== "clash" ||
    !isInPlayZone(card)
  )
    return false;
  // This is a relative grant. Do not change the opposing card's printed
  // affiliations, its controller's effects, or cards in other zones.
  const cards = Object.values(state.cards);
  for (const source of cards) {
    if (source.controller !== controller || !isInPlayZone(source)) continue;
    for (const ability of abilitiesOf(getDefinition(state, source.instanceId))) {
      const grant = ability.kind === "static" && ability.opposingClashAffiliationForEffects;
      if (
        !grant ||
        !affiliations.includes(grant.affiliation) ||
        isSuppressed(state, source.instanceId)
      )
        continue;
      if (
        cards.some(
          (c) =>
            c.controller === controller &&
            isInPlayZone(c) &&
            matchesCharacterName(getDefinition(state, c.instanceId), grant.whileControlling),
        )
      )
        return true;
    }
  }
  return false;
}

/** Zones in which a face-up permanent exists for static-effect purposes (rule 110.1). */
export function isInPlayZone(card: RuntimeCard): boolean {
  return (
    (card.zone === "contender" ||
      card.zone === "clash" ||
      card.zone === "clashground" ||
      card.zone === "accessory") &&
    !card.faceDown &&
    !card.tokenLeftPlay
  );
}

export function hasGraft(definition: AcCardDefinition): boolean {
  return abilitiesOf(definition).some((a) => a.kind === "activated" && a.graft);
}

export function isGrafted(state: MatchState, card: RuntimeCard): boolean {
  return (
    !!card.attachedTo &&
    card.zone === "clash" &&
    state.definitions[card.definitionId].cardType === "clash"
  );
}

export function graftsOn(state: MatchState, hostId: string): RuntimeCard[] {
  if (state.cards[hostId]?.zone !== "clash") return [];
  return Object.values(state.cards).filter(
    (card) => card.attachedTo === hostId && isGrafted(state, card),
  );
}

export function hasPlanet(
  state: MatchState,
  card: RuntimeCard,
  planets: readonly string[],
): boolean {
  const printed = getDefinition(state, card.instanceId).planet?.toLowerCase();
  return planets.some(
    (planet) =>
      planet.toLowerCase() === printed ||
      (planet.toLowerCase() === "synthoria" && graftsOn(state, card.instanceId).length > 0),
  );
}

export function canCounterWithGraft(state: MatchState, playerId: PlayerId): boolean {
  return activeStaticAbilities(state).some(
    (view) => view.source.controller === playerId && view.ability.graftAsCounterAttack,
  );
}

/** Match printed Weapons and Grafted Weapons on the exact host (305.5, 703.23). */
export function hasWeaponAttachments(
  state: MatchState,
  hostId: string,
  selector: Extract<AcTarget, { type: "card" }>,
) {
  const count = selector.weaponCountAtLeast ?? (selector.attachedTokenWeaponName ? 1 : 0);
  if (!count) return true;
  return (
    Object.values(state.cards).filter((card) => {
      if (card.attachedTo !== hostId || !isInPlayZone(card)) return false;
      const face = getDefinition(state, card.instanceId);
      if (
        selector.attachedTokenWeaponName &&
        (!card.isToken || face.name !== selector.attachedTokenWeaponName)
      )
        return false;
      return (
        matchesSubtypes(face, ["weapon", "contender-weapon"]) ||
        graftsOn(state, hostId).includes(card)
      );
    }).length >= count
  );
}

export function matchesCounterRequirements(
  card: RuntimeCard,
  spec: {
    readonly hasCounter?: string;
    readonly counterAtLeast?: number;
    readonly withoutCounter?: string;
    readonly totalCountersAtLeast?: number;
  },
): boolean {
  if (
    spec.hasCounter !== undefined &&
    (card.counters[spec.hasCounter] ?? 0) < (spec.counterAtLeast ?? 1)
  )
    return false;
  if (spec.withoutCounter !== undefined && (card.counters[spec.withoutCounter] ?? 0) > 0)
    return false;
  return (
    spec.totalCountersAtLeast === undefined ||
    Object.values(card.counters).reduce((sum, n) => sum + n, 0) >= spec.totalCountersAtLeast
  );
}

export function isAttachedEmpowerment(state: MatchState, card: RuntimeCard): boolean {
  if (!card.attachedTo) return false;
  const def = state.definitions[card.definitionId];
  return def.cardType === "action" && def.subtype === "empowerment";
}

export function blanksHostKeywords(state: MatchState, hostId: string): boolean {
  if (state.cards[hostId]?.zone !== "clash") return false;
  for (const id in state.cards) {
    const card = state.cards[id];
    if (card.attachedTo !== hostId || !isAttachedEmpowerment(state, card)) continue;
    if (
      !isSuppressed(state, id) &&
      abilitiesOf(getDefinition(state, id)).some(
        (a) => a.kind === "static" && a.suppressHostKeywords,
      )
    )
      return true;
  }
  return false;
}

export function detachCard(state: MatchState, card: RuntimeCard, by?: PlayerId): void {
  const host = card.attachedTo;
  if (isAttachedEmpowerment(state, card)) return;
  const grafted = isGrafted(state, card);
  card.attachedTo = undefined;
  if (grafted) card.ready = false;
  else card.zone = "accessory";
  if (by && host && !grafted)
    fireTriggers(
      state,
      { event: "detached", eventCardId: card.instanceId, sourceId: host, effectController: by },
      { state, playerId: by, sourceId: host },
    );
}

/** Rule 407.4 - attached Weapons return to their owner's Accessory Zone when the host leaves play. */
export function detachAttachedCards(state: MatchState, hostId: string, hostLeaving = false): void {
  for (const card of Object.values(state.cards)) {
    if (card.attachedTo === hostId) {
      if (isAttachedEmpowerment(state, card)) {
        if (hostLeaving)
          moveCardToZone(state, card.instanceId, "oblivion", undefined, "empowerment");
        continue;
      }
      detachCard(state, card);
    }
  }
}

/** 110.2. Expire exactly the transfers made by this source. A newer
 * temporary effect still controls the card until its own duration expires. */
function expireSourceControl(state: MatchState, sourceId: string) {
  for (const card of Object.values(state.cards)) {
    const layers = card.controlUntilLeave;
    if (!layers) continue;
    for (let i = layers.length - 1; i >= 0; i--) {
      const layer = layers[i];
      if (layer.sourceId !== sourceId) continue;
      const next = layers[i + 1];
      if (next) {
        if (next.priorBeforeEndOfTurn !== undefined)
          next.priorBeforeEndOfTurn = layer.priorBeforeEndOfTurn ?? layer.prior;
        else {
          next.prior = layer.prior;
          next.priorBeforeEndOfTurn = layer.priorBeforeEndOfTurn;
        }
      } else if (card.controllerBeforeEndOfTurn !== undefined) {
        card.controllerBeforeEndOfTurn = layer.priorBeforeEndOfTurn ?? layer.prior;
      } else {
        if (card.controller !== layer.prior && state.clash?.attackerId === card.instanceId)
          state.clash.attackerRemoved = true;
        card.controller = layer.prior;
        card.controllerBeforeEndOfTurn = layer.priorBeforeEndOfTurn;
        logMove(state, {
          type: "effect.controlExpired",
          message: `${getDefinition(state, card.instanceId).name}'s temporary control effect ends.`,
          public: true,
        });
      }
      layers.splice(i, 1);
    }
    if (!layers.length) delete card.controlUntilLeave;
  }
}

/** Zones whose cards count as "in play" for leavesPlay purposes (zone-only; face-down cards in them are still in play). */
// 408.3: entering the Resource Zone is not entry, but does not leave play either.
const LEAVES_PLAY_ZONES: readonly AcZone[] = [
  "contender",
  "clash",
  "clashground",
  "accessory",
  "resource",
];

/** 306.7, 409.7: Actions in Standby are in play; pending permanents are not. */
function occupiesPlayZone(state: MatchState, card: RuntimeCard): boolean {
  return (
    LEAVES_PLAY_ZONES.includes(card.zone) ||
    (card.zone === "standby" && getDefinition(state, card.instanceId).cardType === "action")
  );
}

interface ZoneMoveSnapshot {
  readonly card: RuntimeCard;
  readonly gainedSynthoria: boolean;
  readonly keywords: readonly AcKeyword[];
  readonly grantedAbilities: readonly AcAbility[];
  readonly suppressed: boolean;
  readonly sentToOblivion: boolean;
  readonly sentBy?: PlayerId;
  readonly initialAttack: number;
}
interface PreparedZoneMove {
  readonly mustSend?: boolean;
  readonly destination: AcZone;
  readonly beforeMove?: ZoneMoveSnapshot;
}

function collectLeaveTriggers(
  state: MatchState,
  cardId: string,
  snapshot: ZoneMoveSnapshot,
  eventCardObjectVersion = state.cards[cardId]?.objectVersion ?? 0,
): void {
  if (snapshot.card.zone === "clashground") {
    const counts = (state.clashgroundsLeftPlayThisTurn ??= {});
    counts[snapshot.card.controller] = (counts[snapshot.card.controller] ?? 0) + 1;
  }
  const event = {
    sourceId: cardId,
    eventCardId: cardId,
    cardBeforeMove: snapshot.card,
    eventCardObjectVersion,
    initialAttackBeforeMove: snapshot.initialAttack,
    gainedSynthoriaBeforeMove: snapshot.gainedSynthoria,
    keywordsBeforeMove: snapshot.keywords,
    grantedAbilitiesBeforeMove: snapshot.grantedAbilities,
    suppressedBeforeMove: snapshot.suppressed,
  };
  const context = { state, playerId: snapshot.card.controller, sourceId: cardId };
  const options = { includeSources: [cardId] };
  fireTriggers(state, { event: "leavesPlay", ...event }, context, options);
  if (snapshot.sentToOblivion)
    fireTriggers(state, { event: "sentToOblivion", ...event }, context, options);
  // AC6-065. Record the first qualifying send before the next simultaneous
  // departure. It can precede the attachment or the Contender gaining the trigger.
  if (
    snapshot.sentToOblivion &&
    snapshot.sentBy === snapshot.card.controller &&
    snapshot.card.zone === "clash" &&
    !snapshot.card.faceDown &&
    getDefinition(state, cardId).cardType === "clash" &&
    !state.sentOwnClashThisTurn?.[snapshot.sentBy]
  ) {
    (state.sentOwnClashThisTurn ??= {})[snapshot.sentBy] = true;
    fireTriggers(
      state,
      { event: "firstOwnClashSent", effectController: snapshot.sentBy, ...event },
      context,
      options,
    );
  }
}

/** An Oblivion cost cannot be paid with a card that would be banished instead. */
export function banishesOnDeparture(
  state: MatchState,
  cardId: string,
  replacements = activeStaticAbilities(state),
) {
  const card = state.cards[cardId];
  return (
    occupiesPlayZone(state, card) &&
    (card.temporaryMods.some((m) => m.banishOnLeave) ||
      replacements.some(
        (view) => view.ability.banishOnLeave && staticModTargetsCard(state, view, cardId),
      ))
  );
}

/** 609.4–5. Move the counters while the departing card is still in play, once
 * per leaving card. Use the same cost-free move as other counter transfers. */
function collectDepartingCounters(state: MatchState, card: RuntimeCard) {
  if (!Object.values(card.counters).some((n) => n > 0)) return;
  for (const { ability, source } of activeStaticAbilities(state)) {
    const transfer = ability.collectDepartingCounters;
    if (!transfer || source.instanceId === card.instanceId) continue;
    const amount = card.counters[transfer.counter] ?? 0;
    if (!amount) continue;
    const ctx = {
      state,
      playerId: source.controller,
      sourceId: source.instanceId,
      selectedCardIds: [card.instanceId],
    };
    executeEffects(
      [
        {
          type: "moveCounters",
          counter: transfer.counter,
          source: { type: "selected" },
          target: { type: "source" },
          amount,
        },
      ],
      ctx,
    );
    if (source.attachedTo && !card.counters[transfer.counter])
      executeEffects(
        [
          {
            type: "modifyStats",
            defense: transfer.hostDefense,
            duration: "endOfTurn",
            target: { type: "self" },
          },
        ],
        ctx,
      );
  }
}

/** 101.4/605.2d-e: prepare replacements and leave observers before any send. */
export function sendCardsToOblivionSimultaneously(
  state: MatchState,
  cardIds: readonly string[],
  actor: PlayerId,
  must = false,
): readonly string[] {
  const replacements = activeStaticAbilities(state);
  const sendIds = [...new Set(cardIds)].filter(
    (id) => state.cards[id] && (must || canSendToOblivion(state, id)),
  );
  for (const id of sendIds)
    if (occupiesPlayZone(state, state.cards[id])) collectDepartingCounters(state, state.cards[id]);
  const plans = sendIds.map((cardId) => {
    const card = state.cards[cardId];
    const leavesPlay = occupiesPlayZone(state, card);
    const destination: AcZone = banishesOnDeparture(state, cardId, replacements)
      ? "banished"
      : "oblivion";
    return {
      cardId,
      fromZone: card.zone,
      prepared: {
        destination,
        mustSend: must,
        ...(leavesPlay
          ? {
              beforeMove: {
                card: structuredClone(card),
                gainedSynthoria: graftsOn(state, cardId).length > 0,
                keywords: effectiveKeywords(state, cardId),
                grantedAbilities: grantedTriggerAbilities(state, cardId),
                suppressed: isSuppressed(state, cardId),
                sentToOblivion: destination === "oblivion",
                sentBy: actor,
                initialAttack: initialAttack(state, cardId),
              },
            }
          : {}),
      },
    };
  });
  // Queue from the complete pre-event board. These effects cannot resolve
  // until the enclosing command finishes all sends and later instructions.
  for (const { cardId, prepared } of plans)
    if (prepared.beforeMove)
      collectLeaveTriggers(
        state,
        cardId,
        prepared.beforeMove,
        (prepared.beforeMove.card.objectVersion ?? 0) + 1,
      );
  for (const { cardId, prepared } of plans)
    moveCardToZone(state, cardId, prepared.destination, actor, "send", prepared);
  // 609.6: a send replaced by banishment never occurred. Capture before
  // leave-linked returns can move any of these objects again.
  const sent = plans
    .filter(
      ({ cardId, fromZone, prepared }) =>
        fromZone !== "oblivion" &&
        prepared.destination === "oblivion" &&
        state.cards[cardId]?.zone === "oblivion",
    )
    .map(({ cardId }) => cardId);
  // 403.3: retain the existing pile, but let each owner arrange simultaneous arrivals.
  for (const playerId of [state.activePlayer, opponentOf(state.activePlayer)]) {
    const arrivals = plans.filter(
      ({ cardId, fromZone, prepared }) =>
        fromZone !== "oblivion" &&
        prepared.destination === "oblivion" &&
        state.cards[cardId]?.zone === "oblivion" &&
        !state.cards[cardId]?.isToken &&
        state.cards[cardId]?.owner === playerId,
    );
    if (arrivals.length < 2) continue;
    state.pendingChoices.push({
      id: `order-oblivion-${state.nextChoiceNumber++}`,
      kind: "ordering",
      purpose: "oblivion",
      playerId,
      sourceId: arrivals[0].cardId,
      prompt: "Order simultaneous Oblivion arrivals · top card first",
      candidates: [...arrivals].reverse().map(({ cardId }) => ({
        id: cardId,
        cardId,
        label: getDefinition(state, cardId).name,
      })),
    });
  }
  // Ordinary Oblivion-entry observers use the complete post-event board.
  for (const { cardId, fromZone, prepared } of plans) {
    if (prepared.destination !== "oblivion" || fromZone === "oblivion") continue;
    const card = state.cards[cardId];
    fireTriggers(
      state,
      {
        event: "putIntoOblivion",
        observedBeforeMove: prepared.beforeMove?.card,
        sourceId: cardId,
        eventCardId: cardId,
        fromZone,
        eventPlayerId: card.owner,
      },
      { state, playerId: card.owner, sourceId: cardId },
    );
  }
  for (const { cardId, prepared } of plans)
    if (prepared.beforeMove)
      resolveZoneReturns(state, cardId, prepared.beforeMove.card.objectVersion ?? 0);
  return sent;
}

/** Target declarations retain the answered play's original objects (113.6, 400.6). */
export function answeredTargetObjects(state: MatchState): Readonly<Record<string, number>> {
  const item = state.standby.at(-1);
  if (!item) return {};
  const ids = [
    ...(item.declaredTargetIds ?? []),
    ...(item.selectedCardIds ?? []),
    ...(item.targetId ? [item.targetId] : []),
    ...(item.hostTargetId ? [item.hostTargetId] : []),
  ];
  return Object.fromEntries(
    ids
      .filter((id) => state.cards[id])
      .map((id) => [id, item.targetObjectVersions?.[id] ?? state.cards[id].objectVersion ?? 0]),
  );
}

/** A per-turn ability limit belongs to one game object, not its physical card (400.6). */
export function oncePerTurnObjectKey(card: RuntimeCard, abilityKey: string | number): string {
  return `${card.instanceId}@${card.objectVersion ?? 0}#${abilityKey}`;
}

export function restorePrintedFace(card: RuntimeCard): void {
  if (card.definitionBeforeCopy === undefined) return;
  card.definitionId = card.definitionBeforeCopy;
  delete card.definitionBeforeCopy;
}

/** AC7-174. Check the recipient when a resource changes controllers. */
export function setsResourcesFaceDown(state: MatchState, playerId: PlayerId) {
  return activeStaticAbilities(state).some(
    (view) =>
      view.source.instanceId === state.players[playerId].contenderId &&
      view.ability.faceDownResources,
  );
}

export function moveCardToZone(
  state: MatchState,
  cardId: string,
  zone: AcZone,
  actor?: PlayerId,
  cause: "move" | "send" | "defeat" | "correction" | "empowerment" = "move",
  prepared?: PreparedZoneMove,
): void {
  const card = state.cards[cardId];
  if (!card) throw new Error(`Missing runtime card: ${cardId}`);
  if (cause !== "correction" && cause !== "empowerment" && isAttachedEmpowerment(state, card))
    return;
  if (cause === "send" && !prepared?.mustSend && !canSendToOblivion(state, cardId)) return;
  const fromZone = card.zone;
  if (card.isActionCopy && zone !== "standby") {
    // 708.3a: a nonphysical Action copy ceases; it does not become an Oblivion/hand card.
    card.copyCeased = true;
    card.zone = "oblivion";
    card.objectVersion = (card.objectVersion ?? 0) + 1;
    state.standby = state.standby.filter((item) => item.cardId !== cardId);
    return;
  }
  const fromObjectVersion = card.objectVersion ?? 0;
  if (card.isToken && card.tokenLeftPlay) return;
  const definition = getDefinition(state, cardId);
  if (!LEAVES_PLAY_ZONES.includes(zone) && cannotLeavePlay(state, card)) return;
  const tokenLeavesPlay =
    card.isToken &&
    zone !== fromZone &&
    !(
      definition.cardType === "accessory" &&
      (definition.subtype === "weapon" || definition.subtype === "contender-weapon") &&
      ["clash", "accessory"].includes(fromZone) &&
      ["clash", "accessory"].includes(zone)
    );
  if (isInPlayZone(card) && !LEAVES_PLAY_ZONES.includes(zone))
    state.delayedClashDamageTriggers = state.delayedClashDamageTriggers.filter(
      (trigger) => trigger.cardId !== cardId,
    );
  if (isInPlayZone(card) && !LEAVES_PLAY_ZONES.includes(zone))
    state.delayedDefeatTriggers = state.delayedDefeatTriggers.filter(
      (trigger) => trigger.cardId !== cardId,
    );
  if (isInPlayZone(card) && !LEAVES_PLAY_ZONES.includes(zone)) card.detachAfterClash = undefined;
  if (
    cause !== "correction" &&
    !prepared &&
    occupiesPlayZone(state, card) &&
    !LEAVES_PLAY_ZONES.includes(zone) &&
    banishesOnDeparture(state, cardId)
  )
    zone = "banished";
  if (
    !prepared &&
    cause !== "correction" &&
    occupiesPlayZone(state, card) &&
    (!LEAVES_PLAY_ZONES.includes(zone) || tokenLeavesPlay)
  )
    collectDepartingCounters(state, card);
  if (cause !== "correction" && zone === "banished" && card.zone !== "banished") {
    state.pendingBanished.push(cardId);
    state.pendingBanishedSnapshots[cardId] = {
      card: structuredClone(card),
      keywords: effectiveKeywords(state, cardId),
    };
    const credited = actor ?? card.controller;
    state.banishedThisTurn[credited] += 1;
  }
  if (
    cause !== "correction" &&
    fromZone === "clash" &&
    zone === "hand" &&
    card.controller === card.owner &&
    getDefinition(state, cardId).cardType === "clash"
  ) {
    state.clashReturnedToHandThisTurn[card.owner] += 1;
  }
  const beforeMove =
    cause === "correction"
      ? undefined
      : prepared
        ? prepared.beforeMove
        : zone !== card.zone &&
            (occupiesPlayZone(state, card) || card.zone === "resource") &&
            (!LEAVES_PLAY_ZONES.includes(zone) || tokenLeavesPlay)
          ? {
              card: structuredClone(card),
              gainedSynthoria: graftsOn(state, cardId).length > 0,
              keywords: effectiveKeywords(state, cardId),
              grantedAbilities: grantedTriggerAbilities(state, cardId),
              suppressed: isSuppressed(state, cardId),
              sentToOblivion: cause === "send" && zone === "oblivion",
              sentBy: actor,
              initialAttack: initialAttack(state, cardId),
            }
          : undefined;
  const fromPlay = isInPlayZone(card) || card.zone === "standby";
  if (LEAVES_PLAY_ZONES.includes(fromZone) && !LEAVES_PLAY_ZONES.includes(zone)) {
    expireSourceControl(state, cardId);
    delete card.controlUntilLeave;
  }
  if (fromPlay && zone !== card.zone) {
    detachAttachedCards(state, cardId, !LEAVES_PLAY_ZONES.includes(zone));
  }
  if (beforeMove) {
    // Save controller, counters, keywords, and granted effects before cleanup.
    card.initialAttackAtLeave = beforeMove.initialAttack;
  }
  if (cause === "send" && zone === "oblivion" && card.zone !== "oblivion" && fromPlay) {
    // Only explicit sends and Necrotic enable send-matter replay conditions ("if a card you
    // don't control was sent to Oblivion this turn").
    state.sentToOblivionThisTurn[card.controller] =
      (state.sentToOblivionThisTurn[card.controller] ?? 0) + 1;
    if (definition.cardType === "clash" && !card.faceDown) {
      if (card.isToken) (state.defeatedOrSentClashTokensThisTurn ??= []).push(definition.name);
      const sent = (state.clashSentThisTurn ??= {});
      sent[card.controller] = (sent[card.controller] ?? 0) + 1;
    }
  }
  if (zone !== card.zone && ["hand", "deck", "oblivion", "banished"].includes(zone)) {
    // Rule 400.6: damage history belongs to the old object.
    delete state.damageDealtBySourceThisTurn[cardId];
  }
  if (zone !== card.zone) {
    card.sendAfterClash = undefined;
    card.readyAfterClash = undefined;
    card.distracted = false;
    card.distractedThisTurn = false;
    delete card.defeatedInClashOnTurn;
    delete card.dealtDamageThisClash;
  }
  if (zone !== card.zone) {
    const order = state.oblivionOrder[card.owner];
    const index = order.indexOf(cardId);
    if (index >= 0) order.splice(index, 1);
    if (zone === "oblivion") order.unshift(cardId);
  }
  if (zone !== card.zone && !beforeMove) delete card.initialAttackAtLeave;
  if (card.zone === "standby" && zone !== "standby") {
    // 400.6: a card moved out of Standby no longer represents its pending play.
    // Activated effects whose physical source stays in play remain independent.
    state.standby = state.standby.filter((item) => item.cardId !== cardId);
  }
  if (
    zone !== fromZone &&
    (["hand", "deck", "oblivion", "banished"].includes(zone) ||
      ["hand", "deck", "oblivion", "banished"].includes(fromZone))
  )
    card.objectVersion = (card.objectVersion ?? 0) + 1;
  if (tokenLeavesPlay) card.tokenLeftPlay = true;
  // Every departure from the deck removes its ordering entry, even when
  // the effect uses a bound card instead of a draw/search helper (400.6).
  if (fromZone === "deck" && zone !== "deck") {
    const deck = state.deckOrder[card.owner];
    const index = deck.indexOf(cardId);
    if (index >= 0) deck.splice(index, 1);
  }
  if (zone !== "clash") delete card.empoweredClash;
  card.zone = zone;
  if (cause === "send" && fromZone !== "oblivion" && zone === "oblivion")
    (state.sentObjectsThisTurn ??= {})[cardId] = card.objectVersion ?? 0;
  if (cause === "defeat" && fromZone === "clash" && zone === "oblivion" && state.clash)
    card.defeatedInClashOnTurn = state.turnNumber;
  if (zone === "resource") {
    card.ready = true;
    card.faceDown = setsResourcesFaceDown(state, card.controller);
  }
  if (zone === "hand" || zone === "deck" || zone === "oblivion" || zone === "banished") {
    // A transferred card returns to its owner's zones when it leaves play.
    card.controller = card.owner;
    card.controllerBeforeEndOfTurn = undefined;
    card.faceDown = false;
    card.clashDamage = 0;
    card.phaseDamage = 0;
    delete card.retainedPhaseDamage;
    delete card.turnPhaseDamage;
    delete card.phaseDamageWithBothDurations;
    card.temporaryMods = [];
    card.exhausted = false;
    // Leaves-play triggers may still ask what the card carried ("if it had
    // four or more Collection Counters on it"), so snapshot before wiping.
    card.countersAtLeave = { ...card.counters };
    card.counters = {};
    card.removeCountersAfterClash = undefined;
    card.attachedTo = undefined;
    card.boundTargetId = undefined;
    card.boundHostTargetId = undefined;
    card.enteredPlayOnTurn = undefined;
    card.necroticMarked = false;
  }
  // A return stops tracking an object as soon as it leaves its Banished Zone (400.6).
  if (fromZone === "banished" && zone !== fromZone)
    state.pendingZoneReturns = state.pendingZoneReturns.filter(
      (entry) => entry.cardId !== cardId || entry.objectVersion !== fromObjectVersion,
    );
  if (beforeMove && !prepared) collectLeaveTriggers(state, cardId, beforeMove);
  if (zone !== fromZone) restorePrintedFace(card);
  if (cause !== "correction" && !prepared && zone === "oblivion" && fromZone !== "oblivion") {
    fireTriggers(
      state,
      {
        event: "putIntoOblivion",
        observedBeforeMove: beforeMove?.card,
        sourceId: cardId,
        eventCardId: cardId,
        fromZone,
        eventPlayerId: card.owner,
      },
      { state, playerId: card.owner, sourceId: cardId },
    );
  }
  if (beforeMove && !prepared) resolveZoneReturns(state, cardId, fromObjectVersion);
}

/** 704.7b-f: printed Exclusive applies to every permanent and survives suppression. */
/** 704.19c-d: either same-name object having Bound prevents resource duplication. */
export function boundResourceConflict(
  state: MatchState,
  cardId: string,
  controller: PlayerId,
  departingResourceId?: string,
): boolean {
  const definition = getDefinition(state, cardId);
  const bound = effectiveKeywords(state, cardId).includes("bound");
  return Object.values(state.cards).some(
    (other) =>
      other.instanceId !== cardId &&
      other.instanceId !== departingResourceId &&
      other.controller === controller &&
      other.zone === "resource" &&
      getDefinition(state, other.instanceId).name === definition.name &&
      (bound || effectiveKeywords(state, other.instanceId).includes("bound")),
  );
}

export function canEnterResource(
  state: MatchState,
  cardId: string,
  controller: PlayerId,
  departingResourceId?: string,
): boolean {
  return (
    !effectiveKeywords(state, cardId).includes("rivaled") &&
    !boundResourceConflict(state, cardId, controller, departingResourceId)
  );
}

export function exclusiveNameConflict(
  state: MatchState,
  definition: AcCardDefinition,
  controller: PlayerId,
  exceptId?: string,
): boolean {
  const exclusive = "keywords" in definition && definition.keywords?.includes("exclusive");
  return Object.values(state.cards).some((card) => {
    if (
      card.instanceId === exceptId ||
      card.controller !== controller ||
      card.tokenLeftPlay ||
      !["clash", "accessory", "clashground", "contender"].includes(card.zone)
    )
      return false;
    const other = getDefinition(state, card.instanceId);
    return (
      other.name === definition.name &&
      (exclusive || effectiveKeywords(state, card.instanceId).includes("exclusive"))
    );
  });
}

/** Rule 111: create a token, unless Exclusive forbids its entry (704.7d). */
export function createToken(
  state: MatchState,
  playerId: PlayerId,
  spec: AcTokenSpec,
): RuntimeCard | undefined {
  const defId = `token-${spec.name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")}-${state.nextInstanceNumber}`;
  if (!state.definitions[defId]) {
    const base = {
      id: defId,
      name: spec.name,
      colors: spec.colors ?? [],
      planet: spec.planet,
      additionalSubtypes: spec.additionalSubtypes,
      cost: spec.cost ?? { total: 0 },
      rarity: "common" as const,
      text: spec.text ?? "",
      abilities: spec.abilities ?? [],
      keywords: spec.keywords ?? [],
    };
    const definition: AcCardDefinition =
      spec.cardType === "accessory"
        ? spec.subtype === "weapon" || spec.subtype === "contender-weapon"
          ? {
              ...base,
              cardType: "accessory",
              subtype: spec.subtype,
              attachCost: spec.attachCost ?? {},
              ...(spec.effectAttachOnly ? { effectAttachOnly: true as const } : {}),
            }
          : { ...base, cardType: "accessory", subtype: "relic" }
        : {
            ...base,
            cardType: "clash",
            affiliation: spec.affiliation,
            attack: spec.attack ?? 1,
            defense: spec.defense ?? 1,
          };
    state.definitions[defId] = definition;
  }
  if (exclusiveNameConflict(state, state.definitions[defId], playerId)) {
    delete state.definitions[defId];
    return undefined;
  }
  const zone: AcZone = spec.cardType === "accessory" ? "accessory" : "clash";
  const instanceId = `${playerId}-${state.nextInstanceNumber++}`;
  const card: RuntimeCard = {
    instanceId,
    definitionId: defId,
    owner: playerId,
    controller: playerId,
    zone,
    ready: true,
    faceDown: false,
    clashDamage: 0,
    phaseDamage: 0,
    temporaryMods: [],
    necroticMarked: false,
    counters: {},
    isToken: true,
    enteredPlayOnTurn: state.turnNumber,
  };
  state.cards[instanceId] = card;
  if (spec.cardType === "clash") state.clashEnteredThisTurn[playerId] += 1;
  return card;
}

export function clashCardsInPlay(state: MatchState, playerId: PlayerId): RuntimeCard[] {
  return Object.values(state.cards).filter(
    (card) =>
      card.controller === playerId &&
      card.zone === "clash" &&
      card.faceDown === false &&
      getDefinition(state, card.instanceId).cardType === "clash",
  );
}

const numberedKinds = [
  "awe-factor",
  "barrage",
  "brutal",
  "enrage",
  "merge",
  "recover",
  "restore",
  "shroud",
  "siege",
] as const satisfies readonly AcNumberedKeyword[];
export function isNumberedKeyword(keyword: AcKeyword): keyword is AcNumberedKeyword {
  return numberedKinds.some((k) => k === keyword);
}

function numberedValue(definition: AcCardDefinition, keyword: AcNumberedKeyword): number {
  if (definition.cardType !== "clash") return 0;
  return definition.keywordValues?.[keyword] ?? 0;
}

/** Highest-value rule for numbered abilities (704.2d); values are printed data. */
export function keywordValue(
  state: MatchState,
  cardId: string,
  keyword: AcNumberedKeyword,
): number {
  const card = state.cards[cardId];
  if (!card || !effectiveKeywords(state, cardId).includes(keyword)) return 0;
  const shared = clashKeywordDonors(state, cardId)
    .filter(
      (donor) =>
        !card.temporaryMods.some(
          (mod) =>
            mod.prohibitKeyword === keyword &&
            !mod.retainedSharedKeywordDonors?.includes(
              `${donor.instanceId}@${donor.objectVersion ?? 0}`,
            ),
        ),
    )
    .map((donor) => localKeywordValue(state, donor.instanceId, keyword));
  const value = Math.max(localKeywordValue(state, cardId, keyword), ...shared);
  if (keyword !== "brutal") return value;
  return activeStaticAbilities(state).reduce(
    (n, view) =>
      n +
      (view.source.controller === card.controller ? (view.ability.increaseFriendlyBrutal ?? 0) : 0),
    value,
  );
}

/** 704.38. Each targeted card adds its highest Shroud once, including
 * friendly cards. Non-targeted instructions and combat are unaffected. */
export function targetingCost(
  state: MatchState,
  payer: PlayerId,
  ids: readonly (string | undefined)[],
): number {
  let total = 0;
  const protectedHosts = new Set<string>();
  for (const id of new Set(ids)) {
    const card = id && state.cards[id];
    if (!card || !isInPlayZone(card)) continue;
    total += keywordValue(state, card.instanceId, "shroud");
    protectedHosts.add(card.instanceId);
    if (card.attachedTo) protectedHosts.add(card.attachedTo);
  }
  // AC7-202 counts the opposing effect once, including a target on an attachment.
  if (protectedHosts.size)
    for (const { source, ability } of activeStaticAbilities(state)) {
      if (source.controller !== payer && protectedHosts.has(source.instanceId))
        total += ability.opposingTargetSurcharge ?? 0;
    }
  return total;
}

function localKeywordValue(state: MatchState, cardId: string, keyword: AcNumberedKeyword): number {
  const card = state.cards[cardId];
  if (!card || !computeKeywords(state, cardId, false).includes(keyword)) return 0;
  const printed = isSuppressed(state, cardId)
    ? 0
    : numberedValue(state.definitions[card.definitionId], keyword);
  // Rule 704.2d/704.23e - multiple instances never stack: the highest value
  // among the printed keyword and every granted copy applies. A granted copy
  // without an explicit value counts as 1 ("gets Enrage").
  const grantedValues = unsuppressedGrantedMods(state, cardId)
    .filter((mod) => mod.keyword === keyword && mod.keywordValue !== undefined)
    .map((mod) => mod.keywordValue ?? 0);
  const staticValues = activeStaticAbilities(state).flatMap((view) => {
    const variable = view.ability.keywordCountValue;
    if (variable?.keyword === keyword && view.source.instanceId === cardId) {
      const ids = resolveEffectTargets(state, variable.target, {
        state,
        playerId: card.controller,
        sourceId: cardId,
      });
      if (!variable.countPips) return [ids.length];
      return ids
        .map((id) => {
          const face = getDefinition(state, id);
          return face.cardType === "contender"
            ? 0
            : Object.values(face.cost.pips ?? {}).reduce((sum, n) => sum + n, 0);
        })
        .concat([0]);
    }
    const grant = view.ability.kind === "static" ? view.ability.grantKeyword : undefined;
    if (!grant || grant.keyword !== keyword) return [];
    if (!staticGrantSurvivesSuppression(state, cardId, view)) return [];
    if (!staticModTargetsCard(state, view, cardId)) return [];
    if (
      card.temporaryMods.some(
        (mod) =>
          mod.prohibitKeyword === keyword &&
          !mod.retainedStaticKeywordGrants?.includes(staticGrantKey(view)),
      )
    )
      return [];
    return [grant.value ?? 1];
  });
  const grantedFallback =
    !staticValues.length &&
    !grantedValues.length &&
    computeKeywords(state, cardId, false).includes(keyword)
      ? 1
      : 0;
  return Math.max(printed, ...grantedValues, ...staticValues, grantedFallback);
}

export function hasKeyword(state: MatchState, cardId: string, keyword: AcKeyword): boolean {
  return effectiveKeywords(state, cardId).includes(keyword);
}

interface StaticAbilityView {
  readonly source: RuntimeCard;
  readonly ability: Extract<AcAbility, { kind: "static" }>;
  readonly abilityIndex: number;
  readonly grantId?: string;
}

let selfStatDepth = 0;

/** Rule 704.21: Oblivion plus any zones explicitly added by active effects. */
export function magnitudeCount(state: MatchState, playerId: PlayerId): number {
  const zones = new Set<AcZone>(["oblivion"]);
  // Inspect only Magnitude modifiers. Enumerating every active static here
  // would recursively evaluate the statics whose Magnitude we are checking.
  for (const card of Object.values(state.cards)) {
    if (card.controller !== playerId || !isInPlayZone(card)) continue;
    const abilities = [
      ...(isSuppressed(state, card.instanceId)
        ? []
        : (getDefinition(state, card.instanceId).abilities ?? [])),
      ...unsuppressedGrantedMods(state, card.instanceId).flatMap((mod) =>
        mod.grantedAbility ? [mod.grantedAbility] : [],
      ),
    ];
    for (const ability of abilities) {
      if (ability.kind !== "static" || !ability.additionalMagnitudeZones) continue;
      if (ability.condition && !conditionMet(state, ability.condition, card)) continue;
      if (
        ability.healthThreshold !== undefined &&
        !thresholdMet(state, card, ability.healthThreshold)
      )
        continue;
      for (const zone of ability.additionalMagnitudeZones) zones.add(zone);
    }
  }
  return Object.values(state.cards).filter(
    (card) => card.owner === playerId && zones.has(card.zone),
  ).length;
}

export function matchesFirstClashPlay(
  state: MatchState,
  card: RuntimeCard,
  filter: Extract<AcTarget, { type: "card" }>["firstClashPlayed"],
) {
  if (!filter) return true;
  const first = state.firstClashPlays?.[card.controller]?.[filter];
  return first?.id === card.instanceId && first.version === (card.objectVersion ?? 0);
}
export function actionModeCount(
  state: MatchState,
  definition: AcCardDefinition,
  source: RuntimeCard,
): number {
  if (definition.cardType !== "action") return 1;
  return (
    (definition.modeCount ?? 1) +
    Number(
      !!definition.additionalModeIf && conditionMet(state, definition.additionalModeIf, source),
    )
  );
}

export function conditionMet(
  state: MatchState,
  condition: AcCondition,
  source: RuntimeCard,
  eventCardId?: string,
  scratch?: EffectContext,
): boolean {
  const compare = (left: number, right: AcComparison): boolean => {
    switch (right.operator) {
      case "eq":
        return left === right.value;
      case "gt":
        return left > right.value;
      case "gte":
        return left >= right.value;
      case "lt":
        return left < right.value;
      case "lte":
        return left <= right.value;
    }
  };
  const controllerFor = (
    controller: "friendly" | "opponent" | "any" | "active" | "eventSource",
  ): PlayerId | "any" =>
    controller === "friendly"
      ? source.controller
      : controller === "opponent"
        ? opponentOf(source.controller)
        : controller === "active"
          ? state.activePlayer
          : // Conditions have no event-source scratch context; they never
            // resolve against the event's card.
            "any";
  switch (condition.type) {
    case "compareContenderHealth":
      return (
        state.players[opponentOf(source.controller)].health >=
        state.players[source.controller].health + condition.offset
      );
    case "playedCardTypeThisTurn":
      return (state.cardsPlayedThisTurn[source.controller][condition.cardType] ?? 0) > 0;
    case "noVictoryResolvedThisTurn":
      return !state.resolvedVictoryThisTurn?.[source.controller];
    case "playedNameThisTurn":
      if (condition.includes) {
        const fragment = condition.name.toLowerCase();
        return compare(
          Object.entries(state.cardsPlayedByNameThisTurn[source.controller]).reduce(
            (count, [name, n]) => (name.includes(fragment) ? count + n : count),
            0,
          ),
          condition.comparison,
        );
      }
      return compare(
        state.cardsPlayedByNameThisTurn[source.controller][condition.name.toLowerCase()] ?? 0,
        condition.comparison,
      );
    case "boundCardHasKeyword": {
      const id = scratch?.bindings?.[condition.binding];
      return !!id && !!state.cards[id] && hasKeyword(state, id, condition.keyword);
    }
    case "selfReady":
      return source.ready === condition.ready;
    case "opposingDefeatThisClash":
      return !!state.clash?.defeatedControllers?.[opponentOf(source.controller)];
    case "targetIsAttacking":
      return !!scratch?.targetId && state.clash?.attackerId === scratch.targetId;
    case "banishedCount": {
      const controller = controllerFor(condition.controller);
      const amount =
        controller === "any"
          ? Object.values(state.banishedThisTurn).reduce((a, b) => a + b, 0)
          : state.banishedThisTurn[controller];
      return compare(amount, condition.comparison);
    }
    case "always":
      return true;
    case "clashTargetHasCounter": {
      if (!state.clash) return false;
      const clashTarget = state.cards[state.clash.targetId];
      return clashTarget !== undefined && (clashTarget.counters[condition.counter] ?? 0) >= 1;
    }
    case "eventCardHasCounter": {
      // Trigger/ability contexts pass the event card; statics have none and
      // never satisfy this condition.
      const eventCard = eventCardId !== undefined ? state.cards[eventCardId] : undefined;
      if (!eventCard) return false;
      if (condition.counter === undefined) {
        // "has a counter you control on it": counters carry no controller,
        // so any Counter satisfies the condition.
        return Object.values(eventCard.counters).some((count) => count >= 1);
      }
      return (eventCard.counters[condition.counter] ?? 0) >= 1;
    }
    case "discardCount": {
      const ownerId = controllerFor(condition.controller);
      const discarded =
        ownerId === "any"
          ? (state.discardedThisTurn["player-one"] ?? 0) +
            (state.discardedThisTurn["player-two"] ?? 0)
          : (state.discardedThisTurn[ownerId] ?? 0);
      return compare(discarded, condition.comparison);
    }
    case "counterSum": {
      const srcCtrl = controllerFor(condition.controller);
      const zones = ["contender", "clash", "clashground", "accessory"];
      let sum = 0;
      for (const card of Object.values(state.cards)) {
        if (srcCtrl !== "any" && card.controller !== srcCtrl) continue;
        if (!zones.includes(card.zone)) continue;
        if (condition.cardTypes) {
          const d = getDefinition(state, card.instanceId);
          if (!condition.cardTypes.includes(d.cardType)) continue;
        }
        sum += card.counters[condition.counter] ?? 0;
      }
      return compare(sum, condition.comparison);
    }
    case "activeTurn":
      return condition.owner === "friendly"
        ? state.activePlayer === source.controller
        : state.activePlayer !== source.controller;
    case "contenderHasAttachedWeapon": {
      const ownerId =
        condition.controller === "friendly"
          ? source.controller
          : condition.controller === "opponent"
            ? opponentOf(source.controller)
            : undefined;
      if (!ownerId) return false;
      const contenderId = state.players[ownerId]?.contenderId;
      if (!contenderId) return false;
      for (const card of Object.values(state.cards)) {
        if (card.attachedTo !== contenderId) continue;
        const attached = getDefinition(state, card.instanceId);
        const isWeapon =
          attached.cardType === "accessory" &&
          (attached.subtype === "weapon" || attached.subtype === "contender-weapon");
        if (!isWeapon) continue;
        if (condition.counter !== undefined && (card.counters[condition.counter] ?? 0) < 1) {
          continue;
        }
        return true;
      }
      return false;
    }
    case "setAmbush":
      return (
        source.zone === "accessory" && source.faceDown && source.setOnTurn !== state.turnNumber
      );
    case "selfInZone":
      return source.zone === condition.zone;
    case "selfStatAtLeast": {
      // Re-entrancy guard: this condition reads the source's effective stats,
      // which re-evaluate this very static. During that evaluation the static
      // itself is excluded, so the threshold reads the card's other bonuses.
      selfStatDepth += 1;
      try {
        if (selfStatDepth > 1) return false;
        const live =
          condition.stat === "attack"
            ? effectiveAttack(state, source.instanceId)
            : effectiveDefense(state, source.instanceId);
        return live >= condition.value;
      } finally {
        selfStatDepth -= 1;
      }
    }
    case "damageDealtThisTurn":
      return compare(
        state.damageDealtBySourceThisTurn[source.instanceId] ?? 0,
        condition.comparison,
      );
    case "healthGainedThisTurn":
      return compare(state.healthGainedThisTurn[source.controller], condition.comparison);
    case "healthLostThisTurn":
      return compare(state.healthLostThisTurn[source.controller], condition.comparison);
    case "healthBelowOpponent": {
      const own = state.players[source.controller].health;
      const rivals = (["player-one", "player-two"] as PlayerId[]).filter(
        (id) => id !== source.controller,
      );
      return rivals.every((id) => own < state.players[id].health);
    }
    case "attachedWeaponCount":
      return compare(
        Object.values(state.cards).filter((card) => {
          const definition = getDefinition(state, card.instanceId);
          return (
            card.attachedTo === source.instanceId &&
            definition.cardType === "accessory" &&
            definition.subtype === "weapon"
          );
        }).length,
        condition.comparison,
      );
    case "hasAttachedWeapon":
      return Object.values(state.cards).some((card) => {
        if (card.attachedTo !== source.instanceId) return false;
        const attached = getDefinition(state, card.instanceId);
        if (
          attached.cardType !== "accessory" ||
          (attached.subtype !== "weapon" && attached.subtype !== "contender-weapon")
        )
          return false;
        if (condition.counter !== undefined && (card.counters[condition.counter] ?? 0) < 1) {
          return false;
        }
        if (
          condition.nameIncludes !== undefined &&
          !attached.name.toLowerCase().includes(condition.nameIncludes.toLowerCase())
        ) {
          return false;
        }
        return true;
      });
    case "playedSubtypeThisTurn": {
      const controller = controllerFor(condition.controller);
      const count =
        controller === "any"
          ? Object.values(state.cardsPlayedBySubtypeThisTurn).reduce(
              (sum, counts) => sum + (counts[condition.subtype] ?? 0),
              0,
            )
          : (state.cardsPlayedBySubtypeThisTurn[controller][condition.subtype] ?? 0);
      return compare(count, condition.comparison);
    }
    case "cardCount": {
      const spec = condition.target;
      if (spec.type !== "card") return false;
      const eventPlayer =
        scratch?.eventPlayerId ?? (eventCardId ? state.cards[eventCardId]?.controller : undefined);
      if (spec.controller === "eventSource" && !eventPlayer) return false;
      const count = Object.values(state.cards).filter((candidate) => {
        if (spec.excludeSelf && candidate.instanceId === source.instanceId) return false;
        return matchesCardSelector(
          state,
          {
            ...spec,
            controller:
              spec.controller === "eventSource"
                ? eventPlayer === source.controller
                  ? "friendly"
                  : "opponent"
                : spec.controller,
            zones: spec.zones ?? ["contender", "clash", "clashground", "accessory"],
          },
          candidate.instanceId === source.instanceId
            ? { ...candidate, controller: source.controller }
            : candidate,
          source.controller,
          eventPlayer,
          source.instanceId,
        );
      }).length;
      return compare(count, condition.comparison);
    }
    case "readiedAnotherClashThisTurn":
      return Object.keys(state.readiedClashesThisTurn?.[source.controller] ?? {}).some(
        (key) => key !== source.instanceId + "@" + (source.objectVersion ?? 0),
      );
    case "portalActivatedThisTurn":
      return !!state.portalActivatedThisTurn;
    case "eventCardDistractedThisTurn":
      return !!eventCardId && !!state.cards[eventCardId]?.distractedThisTurn;
    case "clashTargetDistracted":
      return !!state.clash && !!state.cards[state.clash.targetId]?.distracted;
    case "portal":
      return state.portalOpen === condition.open;
    case "isAttacker":
      return state.clash?.attackerId === source.instanceId;
    case "isObstructor":
      if (!state.clash) return false;
      return condition.target
        ? resolveEffectTargets(state, condition.target, {
            ...scratch,
            state,
            sourceId: source.instanceId,
            playerId: scratch?.playerId ?? source.controller,
          }).some((id) => state.clash?.obstructors.includes(id))
        : state.clash.obstructors.includes(source.instanceId);
    case "isAttackTarget":
      return state.clash?.targetId === source.instanceId;
    case "answeredPlayTargetsHost": {
      const answered = state.standby.at(-1),
        host = source.attachedTo && state.cards[source.attachedTo];
      return (
        !!host &&
        !!answered?.cardId &&
        !answered.trapActivation &&
        isCardBeingPlayed(state, answered.cardId) &&
        answeredTargetObjects(state)[host.instanceId] === (host.objectVersion ?? 0)
      );
    }
    case "answeredPlayTargets": {
      const answered = state.standby.at(-1);
      if (
        !answered?.cardId ||
        answered.trapActivation ||
        state.cards[answered.cardId]?.zone !== "standby"
      )
        return false;
      return (
        resolveEffectTargets(
          state,
          { type: "answeredTargets", selector: condition.target },
          {
            state,
            playerId: source.controller,
            sourceId: source.instanceId,
            answeredTargets: answeredTargetObjects(state),
          },
        ).length > 0
      );
    }
    case "answeredPlayCardType": {
      // Counter activations gate on the play being answered: the top
      // Standby object is that play until both windows pass.
      const answered =
        scratch?.answeredStandbyId !== undefined
          ? state.standby.find((item) => item.id === scratch.answeredStandbyId)
          : state.standby[state.standby.length - 1];
      if (!answered?.cardId) return false;
      const answeredCardId = answered.cardId;
      const definition = getDefinition(state, answeredCardId);
      return (
        (answered.trapActivation
          ? runtimeCardType(state, state.cards[answered.cardId])
          : definition.cardType) === condition.cardType &&
        (condition.subtypes === undefined ||
          (answered.trapActivation
            ? runtimeMatchesSubtypes(state, state.cards[answered.cardId], condition.subtypes)
            : matchesSubtypes(definition, condition.subtypes))) &&
        (condition.trapActivation === undefined ||
          answered.trapActivation === condition.trapActivation) &&
        (condition.keywords === undefined ||
          condition.keywords.every((keyword) =>
            effectiveKeywords(state, answeredCardId).includes(keyword),
          )) &&
        (condition.costAtLeast === undefined ||
          ("cost" in definition &&
            initialResourceCost(state, answered.cardId) >= condition.costAtLeast)) &&
        (!condition.opponentOnly || answered.controller !== source.controller) &&
        (!condition.onControllersTurn || answered.controller === state.activePlayer) &&
        (condition.costAtMost === undefined ||
          ("cost" in definition &&
            initialResourceCost(state, answered.cardId) <= condition.costAtMost))
      );
    }
    case "eventCardIsHost":
      return source.attachedTo !== undefined && source.attachedTo === eventCardId;
    case "clashgroundLeftPlayThisTurn":
      return (
        (state.clashgroundsLeftPlayThisTurn?.[
          condition.controller === "friendly" ? source.controller : opponentOf(source.controller)
        ] ?? 0) > 0
      );
    case "selfAttached":
      return source.attachedTo !== undefined;
    case "hostColor":
      return (
        !!source.attachedTo &&
        getDefinition(state, source.attachedTo).colors.includes(condition.color)
      );
    case "hostControlledBy": {
      const host = source.attachedTo ? state.cards[source.attachedTo] : undefined;
      return (
        host !== undefined &&
        host.controller ===
          (condition.controller === "friendly" ? source.controller : opponentOf(source.controller))
      );
    }
    case "targetDeclared":
      return scratch?.declaredTargetIds?.[condition.index] !== undefined;
    case "targetIsLegal":
      // An omitted optional declaration has no target to become illegal.
      if (
        condition.allowOmitted &&
        condition.target.type === "declared" &&
        condition.target.optional &&
        !scratch?.declaredTargetIds?.[condition.target.index]
      )
        return true;
      return (
        resolveEffectTargets(state, condition.target, {
          ...scratch,
          state,
          sourceId: source.instanceId,
          playerId: scratch?.playerId ?? source.controller,
        }).length > 0
      );
    case "targetDistractedThisTurn":
      return !!scratch?.targetId && !!state.cards[scratch.targetId]?.distractedThisTurn;
    case "targetHasCounter": {
      const targetId = scratch?.targetId;
      if (!targetId) return false;
      return (state.cards[targetId]?.counters[condition.counter] ?? 0) > 0;
    }
    case "hostNameIncludes": {
      const hostId = source?.attachedTo;
      if (!hostId) return false;
      const name = getDefinition(state, hostId).name.toLowerCase();
      return name.includes(condition.nameIncludes.toLowerCase());
    }
    case "hostIsAttacker":
      return state.clash?.attackerId === (source.attachedTo ?? source.instanceId);
    case "contenderHasSymbol": {
      const symbolController = controllerFor(condition.controller);
      if (symbolController === "any") return false;
      // contenderId is the Contender's runtime instance; the definition
      // carries the printed symbols (rule 208.2).
      const contenderCard = state.cards[state.players[symbolController].contenderId];
      if (!contenderCard) return false;
      const contenderDefinition = state.definitions[contenderCard.definitionId];
      return (
        (contenderDefinition?.symbols?.includes(condition.symbol) ?? false) ||
        (contenderDefinition?.cardType === "contender" &&
          matchesAffiliation(contenderDefinition, [condition.symbol]))
      );
    }
    case "sentToOblivionCount": {
      const countController = controllerFor(condition.controller);
      const counts = condition.clashOnly ? state.clashSentThisTurn : state.sentToOblivionThisTurn;
      const count =
        countController === "any"
          ? (counts?.["player-one"] ?? 0) + (counts?.["player-two"] ?? 0)
          : (counts?.[countController] ?? 0);
      return compare(count, condition.comparison);
    }
    case "clashReturnedToHandCount": {
      const controller = controllerFor(condition.controller);
      const count =
        controller === "any"
          ? state.clashReturnedToHandThisTurn["player-one"] +
            state.clashReturnedToHandThisTurn["player-two"]
          : state.clashReturnedToHandThisTurn[controller];
      return compare(count, condition.comparison);
    }
    case "defeatedCount": {
      // Defeats across both players this turn; the affiliation filter keeps
      // only the listed affiliations (every defeat when omitted).
      const count = state.defeatedThisTurn.filter(
        (affiliation, index) =>
          (condition.affiliations === undefined ||
            (affiliation != null &&
              condition.affiliations.some((a) =>
                typeof affiliation === "string" ? affiliation === a : affiliation.includes(a),
              ))) &&
          (condition.hasCounter === undefined ||
            (state.defeatedCountersThisTurn[index]?.[condition.hasCounter] ?? 0) > 0),
      ).length;
      return compare(count, condition.comparison);
    }
    case "targetNameIncludes": {
      const id = scratch?.targetId;
      return (
        !!id &&
        !!state.cards[id] &&
        getDefinition(state, id).name.toLowerCase().includes(condition.name.toLowerCase())
      );
    }
    case "countersRemovedCountAtLeast":
      return (scratch?.countersRemovedCount ?? 0) >= condition.value;
    case "countersAddedCountAtLeast":
      return (scratch?.countersAddedCount ?? 0) >= condition.value;
    case "diminishedHadDiscover":
      return scratch?.diminishedHadDiscover === true;
    case "playedFrom":
      return scratch?.playedFrom === condition.zone;
    case "paidResourceColor":
      return scratch?.paidResourceColors?.includes(condition.color) ?? false;
    case "discardedCountAtLeast":
      return (scratch?.discardedCount ?? 0) >= condition.value;
    case "boundCardInZone": {
      const id = scratch?.bindings?.[condition.binding];
      return id !== undefined && state.cards[id]?.zone === condition.zone;
    }
    case "selectedCardType": {
      const id = scratch?.selectedCardIds?.[0];
      return !!id && !!state.cards[id] && getDefinition(state, id).cardType === condition.cardType;
    }
    case "sharesBoundType": {
      const a = scratch?.bindings?.[condition.left],
        b = scratch?.bindings?.[condition.right];
      return (
        !!a &&
        !!b &&
        !!state.cards[a] &&
        !!state.cards[b] &&
        getDefinition(state, a).cardType === getDefinition(state, b).cardType
      );
    }
    case "boundHasDefeatTrigger": {
      const id = scratch?.bindings?.[condition.binding];
      if (!id || !state.cards[id]) return false;
      const printed = isSuppressed(state, id) ? [] : abilitiesOf(getDefinition(state, id));
      return [...printed, ...grantedTriggerAbilities(state, id)].some(
        (a) => a.kind === "triggered" && a.trigger.event === "defeated",
      );
    }
    case "boundCardType": {
      const id = scratch?.bindings?.[condition.binding];
      if (!id || !state.cards[id]) return false;
      const definition = getDefinition(state, id);
      return (
        condition.cardTypes.includes(definition.cardType) &&
        (condition.subtypes === undefined || matchesSubtypes(definition, condition.subtypes))
      );
    }
    case "boundProperty": {
      if (!scratch?.bindings?.[condition.binding]) return false;
      return compare(evaluateAmount(condition, scratch), condition.comparison);
    }
    case "compareAmounts": {
      if (!scratch) return false;
      return compare(evaluateAmount(condition.left, scratch), {
        operator: condition.operator,
        value: evaluateAmount(condition.right, scratch),
      });
    }
    case "magnitudeAtLeast":
      return magnitudeCount(state, source.controller) >= condition.value;
    case "clashCardCount": {
      const controller = controllerFor(condition.controller);
      if (controller === "any") return false;
      return compare(clashCardsInPlay(state, controller).length, condition.comparison);
    }
    case "compareCounts": {
      const ctx = { state, playerId: source.controller, sourceId: source.instanceId };
      return compare(resolveEffectTargets(state, condition.left, ctx).length, {
        operator: condition.operator,
        value: resolveEffectTargets(state, condition.right, ctx).length,
      });
    }
    case "compareClashCardCounts": {
      const player =
        condition.controller === "friendly" ? source.controller : opponentOf(source.controller);
      const other =
        condition.comparedTo === "friendly" ? source.controller : opponentOf(source.controller);
      return compare(clashCardsInPlay(state, player).length, {
        operator: condition.operator,
        value: clashCardsInPlay(state, other).length,
      });
    }
    case "declaredXAtLeast":
      return (scratch?.xValue ?? 0) >= condition.value;
    case "finalThresholdActive": {
      const contender = getContender(state, source.controller);
      const face = getDefinition(state, contender.instanceId);
      return (
        face.cardType === "contender" &&
        face.finalHealthThreshold !== undefined &&
        thresholdMet(state, contender, face.finalHealthThreshold) &&
        !isSuppressed(state, contender.instanceId)
      );
    }
    case "contenderHealth": {
      const controller = controllerFor(condition.controller);
      if (controller === "any") return false;
      return compare(state.players[controller].health, condition.comparison);
    }
    case "compareResourceCounts": {
      const player =
        condition.controller === "friendly" ? source.controller : opponentOf(source.controller);
      const other =
        condition.comparedTo === "friendly" ? source.controller : opponentOf(source.controller);
      const count = (controller: PlayerId) =>
        Object.values(state.cards).filter(
          (card) => card.controller === controller && card.zone === "resource",
        ).length;
      return compare(count(player), {
        operator: condition.operator,
        value: count(other) + (condition.offset ?? 0),
      });
    }
    case "resourceCount": {
      const controller = controllerFor(condition.controller);
      if (controller === "any") return false;
      const count = Object.values(state.cards).filter(
        (card) => card.controller === controller && card.zone === "resource",
      ).length;
      return compare(count, condition.comparison);
    }
    case "isChallenging": {
      if (!state.clash || state.clash.attackerId !== source.instanceId) return false;
      const targetDefinition = getDefinition(state, state.clash.targetId);
      return targetDefinition.cardType === "clash";
    }
    case "not":
      return !conditionMet(state, condition.condition, source, eventCardId, scratch);
    case "allOf":
      return condition.conditions.every((inner) =>
        conditionMet(state, inner, source, eventCardId, scratch),
      );
    case "movedCountAtLeast":
      return (scratch?.movedCount ?? 0) >= condition.value;
    case "chosenTargetHasAffiliation": {
      const chosen = scratch?.targetId ? state.cards[scratch.targetId] : undefined;
      if (!chosen) return false;
      return hasAffiliationForEffect(state, chosen, source.controller, condition.affiliations);
    }
    case "contenderAttackedThisTurn": {
      if (condition.controller === "eventSource") return false;
      const who =
        condition.controller === "active"
          ? state.activePlayer
          : controllerFor(condition.controller);
      if (who === "any") return false;
      return state.attackedContenderThisTurn[who] ?? false;
    }
    case "attacksDeclaredThisTurn": {
      // Rule 504.1 - attacks declared this turn; the counter is incremented
      // at declaration, before the attack's triggers resolve. With
      // `attackerCardTypes` only those declarations count (official errata:
      // "the second attack you have declared with a Clash card").
      if (condition.controller === "eventSource") return false;
      const who =
        condition.controller === "active"
          ? state.activePlayer
          : controllerFor(condition.controller);
      if (who === "any") return false;
      if (condition.attackerCardTypes) {
        const declared = state.attackAttackerTypesByPlayer[who] ?? [];
        const count = declared.filter((cardType) =>
          condition.attackerCardTypes?.includes(cardType),
        ).length;
        return compare(count, condition.comparison);
      }
      return compare(state.attacksDeclaredByPlayer[who] ?? 0, condition.comparison);
    }
    case "activePhase":
      return state.phase.name === condition.name;
    case "eventCardHasPhaseDamage":
      return (eventCardId ? (state.cards[eventCardId]?.phaseDamage ?? 0) : 0) > 0;
    case "counterCount": {
      // Rule 119 - counters on the source card itself. A leaves-play trigger
      // resolves after the move wiped the live counters, so also consult the
      // snapshot taken when the card left play.
      const live = source.counters[condition.counter] ?? 0;
      if (live > 0) return compare(live, condition.comparison);
      return compare(source.countersAtLeave?.[condition.counter] ?? 0, condition.comparison);
    }
    case "counterTotal": {
      const spec = condition.target;
      if (spec.type !== "card") return false;
      const targetController = controllerFor(spec.controller ?? "any");
      const total = Object.values(state.cards).reduce((sum, card) => {
        const definition = getDefinition(state, card.instanceId);
        const zones = spec.zones ?? ["contender", "clash", "clashground", "accessory"];
        if (!zones.includes(card.zone)) return sum;
        if (targetController !== "any" && card.controller !== targetController) return sum;
        if (spec.cardTypes && !spec.cardTypes.includes(definition.cardType)) return sum;
        return sum + (card.counters[condition.counter] ?? 0);
      }, 0);
      return compare(total, condition.comparison);
    }
  }
}

function thresholdMet(state: MatchState, source: RuntimeCard, threshold: number): boolean {
  const contender = getContender(state, source.controller);
  return state.players[source.controller].health <= threshold && contender.zone === "contender";
}

function staticAbilityActive(state: MatchState, view: StaticAbilityView): boolean {
  const { source, ability } = view;
  if (ability.condition && !conditionMet(state, ability.condition, source)) return false;
  if (
    ability.healthThreshold !== undefined &&
    !thresholdMet(state, source, ability.healthThreshold)
  ) {
    return false;
  }
  return true;
}

/**
 * "This card loses all effects and abilities until end of turn": printed
 * triggers, statics, activations, and keywords are suppressed while any
 * suppression mod is live. Abilities granted after that effect resolves
 * remain available (608.2, Disrupting Presence ruling).
 */
function hostSuppression(state: MatchState, cardId: string): boolean {
  return graftsOn(state, cardId).some(
    (graft) =>
      !graft.temporaryMods.some((m) => m.suppressAbilities) &&
      abilitiesOf(getDefinition(state, graft.instanceId)).some(
        (a) => a.kind === "static" && a.suppressHost,
      ),
  );
}

/** Evaluate the independent, printed suppression effects first. Walking the full
 * static list from here would recurse when it asks whether an ability exists. */
function continuousSuppression(state: MatchState, cardId: string): boolean {
  const subject = state.cards[cardId];
  if (subject?.zone !== "clash") return false;
  const toxic = (subject.counters.toxic ?? 0) > 0;
  if (!state.portalOpen && !toxic) return false;
  const printed = getDefinition(state, cardId);
  if (printed.cardType !== "clash") return false;
  let suppressed = false;
  for (const source of Object.values(state.cards)) {
    if (
      (source.zone !== "clash" && source.zone !== "clashground" && source.zone !== "contender") ||
      !isInPlayZone(source)
    )
      continue;
    for (const [abilityIndex, ability] of abilitiesOf(
      getDefinition(state, source.instanceId),
    ).entries()) {
      if (
        ability.kind !== "static" ||
        (!ability.suppressOtherPlanets &&
          !ability.abilityLossProtection &&
          !ability.suppressOpposingToxicExcept)
      )
        continue;
      if (
        source.temporaryMods.some((mod) => mod.suppressAbilities) ||
        hostSuppression(state, source.instanceId) ||
        !staticAbilityActive(state, { source, ability, abilityIndex })
      )
        continue;
      if (
        toxic &&
        source.controller !== subject.controller &&
        ability.suppressOpposingToxicExcept &&
        !matchesCharacterName(printed, ability.suppressOpposingToxicExcept)
      )
        suppressed = true;
      if (
        state.portalOpen &&
        ability.suppressOtherPlanets &&
        printed.planet !== ability.suppressOtherPlanets
      )
        suppressed = true;
      if (
        ability.abilityLossProtection &&
        resolveEffectTargets(state, ability.abilityLossProtection.target, {
          state,
          playerId: source.controller,
          sourceId: source.instanceId,
        }).includes(cardId)
      )
        return false;
    }
  }
  return suppressed;
}

export function isSuppressed(state: MatchState, cardId: string): boolean {
  return (
    !!state.cards[cardId]?.temporaryMods.some((mod) => mod.suppressAbilities) ||
    hostSuppression(state, cardId) ||
    continuousSuppression(state, cardId)
  );
}

/** A live "can't lose abilities" prohibition applies before ability-removal effects. */
export function canLoseAbilities(state: MatchState, cardId: string): boolean {
  return !activeStaticAbilities(state).some(
    ({ source, ability }) =>
      ability.abilityLossProtection &&
      resolveEffectTargets(state, ability.abilityLossProtection.target, {
        state,
        playerId: source.controller,
        sourceId: source.instanceId,
      }).includes(cardId),
  );
}

/** Later granted effects survive a resolving suppression (608.2, Disrupting Presence ruling). */
function unsuppressedGrantedMods(state: MatchState, cardId: string): readonly TempMod[] {
  if (hostSuppression(state, cardId) || continuousSuppression(state, cardId)) return [];
  const mods = state.cards[cardId]?.temporaryMods ?? [];
  let last = -1;
  for (let index = 0; index < mods.length; index++) if (mods[index].suppressAbilities) last = index;
  return mods.slice(last + 1);
}

function staticGrantKey(view: StaticAbilityView): string {
  return `${view.source.instanceId}@${view.source.objectVersion ?? 0}#${view.grantId ?? view.abilityIndex}`;
}

export function keywordGainProhibited(
  state: MatchState,
  cardId: string,
  keyword: AcKeyword,
): boolean {
  const card = state.cards[cardId];
  if (!card) return false;
  if (blanksHostKeywords(state, cardId)) return true;
  return (
    card.temporaryMods.some(
      (mod) => mod.stripKeyword === keyword || mod.prohibitKeyword === keyword,
    ) ||
    activeStaticAbilities(state).some(
      (view) =>
        view.ability.stripKeyword?.keyword === keyword &&
        staticModTargetsForField(state, view, view.ability.stripKeyword.target).includes(cardId),
    )
  );
}

/** Preserve only the sources already granting the keyword when loss is prohibited. */
export function keywordGainProhibitionSnapshot(
  state: MatchState,
  cardId: string,
  keyword: AcKeyword,
) {
  return {
    prohibitKeyword: keyword,
    retainedStaticKeywordGrants: activeStaticAbilities(state)
      .filter(
        (view) =>
          view.ability.grantKeyword?.keyword === keyword &&
          staticGrantSurvivesSuppression(state, cardId, view) &&
          staticModTargetsCard(state, view, cardId) &&
          !state.cards[cardId]?.temporaryMods.some(
            (mod) =>
              mod.prohibitKeyword === keyword &&
              !mod.retainedStaticKeywordGrants?.includes(staticGrantKey(view)),
          ),
      )
      .map(staticGrantKey),
    retainedSharedKeywordDonors: clashKeywordDonors(state, cardId)
      .filter(
        (donor) =>
          computeKeywords(state, donor.instanceId, false).includes(keyword) &&
          !state.cards[cardId]?.temporaryMods.some(
            (mod) =>
              mod.prohibitKeyword === keyword &&
              !mod.retainedSharedKeywordDonors?.includes(
                `${donor.instanceId}@${donor.objectVersion ?? 0}`,
              ),
          ),
      )
      .map((donor) => `${donor.instanceId}@${donor.objectVersion ?? 0}`),
  };
}

/** An interrupted grant cannot resume during a still-active can't-gain effect. */
export function refreshKeywordGainProhibitions(state: MatchState): void {
  const strips = activeStaticAbilities(state).filter((view) => view.ability.stripKeyword);
  for (const card of Object.values(state.cards)) {
    const live = strips.filter(
      (view) =>
        view.ability.stripKeyword &&
        staticModTargetsForField(state, view, view.ability.stripKeyword.target).includes(
          card.instanceId,
        ),
    );
    const keys = live.map(staticGrantKey);
    card.temporaryMods = card.temporaryMods.filter(
      (mod) =>
        !mod.continuousKeywordProhibitionSource ||
        keys.includes(mod.continuousKeywordProhibitionSource),
    );
    for (const view of live) {
      const key = staticGrantKey(view);
      const strip = view.ability.stripKeyword;
      if (!strip) continue;
      const keyword = strip.keyword;
      if (card.temporaryMods.some((mod) => mod.continuousKeywordProhibitionSource === key))
        continue;
      const snapshot = keywordGainProhibitionSnapshot(state, card.instanceId, keyword);
      card.temporaryMods.push({
        ...snapshot,
        ...(canLoseAbilities(state, card.instanceId)
          ? {
              retainedStaticKeywordGrants: [],
              retainedSharedKeywordDonors: [],
            }
          : {}),
        continuousKeywordProhibitionSource: key,
        expires: "permanent",
      });
    }
  }
  for (const card of Object.values(state.cards)) {
    if (!card.temporaryMods.some((mod) => mod.prohibitKeyword)) continue;
    card.temporaryMods = card.temporaryMods.map((mod) => {
      if (!mod.prohibitKeyword) return mod;
      const current = keywordGainProhibitionSnapshot(state, card.instanceId, mod.prohibitKeyword);
      return {
        ...mod,
        retainedStaticKeywordGrants: (mod.retainedStaticKeywordGrants ?? []).filter((key) =>
          current.retainedStaticKeywordGrants.includes(key),
        ),
        retainedSharedKeywordDonors: (mod.retainedSharedKeywordDonors ?? []).filter((key) =>
          current.retainedSharedKeywordDonors.includes(key),
        ),
      };
    });
  }
}

function staticGrantSurvivesSuppression(
  state: MatchState,
  cardId: string,
  view: StaticAbilityView,
): boolean {
  if (hostSuppression(state, cardId) || continuousSuppression(state, cardId)) return false;
  return (state.cards[cardId]?.temporaryMods ?? []).every(
    (mod) =>
      !mod.suppressAbilities ||
      (mod.suppressedStaticGrants !== undefined &&
        !mod.suppressedStaticGrants.includes(staticGrantKey(view))),
  );
}

export function abilitySuppressionMod(state: MatchState, cardId: string): TempMod {
  return {
    suppressAbilities: true,
    expires: "endOfTurn",
    suppressedStaticGrants: activeStaticAbilities(state)
      .filter(
        (view) =>
          (view.ability.grantKeyword || view.ability.grantAbility) &&
          staticModTargetsCard(state, view, cardId),
      )
      .map(staticGrantKey),
  };
}

/** Positive zone conditions allow abilities to work outside play (101.1). */
export function conditionSpecifiesZone(condition: AcCondition | undefined, zone: AcZone): boolean {
  if (condition?.type === "selfInZone") return condition.zone === zone;
  if (condition?.type === "allOf")
    return condition.conditions.some((inner) => conditionSpecifiesZone(inner, zone));
  return false;
}

export function activeStaticAbilities(state: MatchState): StaticAbilityView[] {
  const views: StaticAbilityView[] = [];
  for (const card of Object.values(state.cards)) {
    const definition = getDefinition(state, card.instanceId);
    const abilities = abilitiesOf(definition);
    const inPlay = isInPlayZone(card);
    let suppressed: boolean | undefined;
    for (const [abilityIndex, ability] of abilities.entries()) {
      if (
        ability.kind !== "static" ||
        (!inPlay && !conditionSpecifiesZone(ability.condition, card.zone))
      )
        continue;
      suppressed ??= isSuppressed(state, card.instanceId);
      if (!suppressed) views.push({ source: card, ability, abilityIndex });
    }
    // A later temporary grant survives an earlier suppression. Keep its
    // original mod index because granted once-per-turn identities depend on it.
    if (
      card.temporaryMods.length &&
      (hostSuppression(state, card.instanceId) || continuousSuppression(state, card.instanceId))
    )
      continue;
    let lastSuppression = -1;
    for (let index = 0; index < card.temporaryMods.length; index++)
      if (card.temporaryMods[index].suppressAbilities) lastSuppression = index;
    for (let index = lastSuppression + 1; index < card.temporaryMods.length; index++) {
      const mod = card.temporaryMods[index];
      const ability = mod.grantedAbility;
      if (
        ability?.kind === "static" &&
        (inPlay || conditionSpecifiesZone(ability.condition, card.zone))
      )
        views.push({
          source: card,
          ability,
          abilityIndex: abilities.length + index,
          grantId: mod.grantedAbilityId,
        });
    }
  }
  return views.filter((view) => staticAbilityActive(state, view));
}

/** Voice's Action grants one play from Banish per source object and turn (703.22b). */
export function voidReplayPermission(
  state: MatchState,
  playerId: PlayerId,
): { sourceId: string; onceKey: string; cardIds: readonly string[] } | undefined {
  if (
    state.phase.name !== "primary" ||
    state.activePlayer !== playerId ||
    state.standby.length ||
    state.pendingChoices.length
  )
    return undefined;
  for (const view of activeStaticAbilities(state)) {
    if (view.source.controller !== playerId || !view.ability.allowVoidReplay) continue;
    const onceKey = oncePerTurnObjectKey(view.source, view.abilityIndex);
    if (!state.oncePerTurnUsed[onceKey])
      return {
        sourceId: view.source.instanceId,
        onceKey,
        cardIds: Object.values(state.cards)
          .filter(
            (card) =>
              card.owner === playerId &&
              card.zone === "banished" &&
              abilitiesOf(getDefinition(state, card.instanceId)).some(
                (ability) => ability.kind === "triggered" && ability.trigger.event === "banished",
              ),
          )
          .map((card) => card.instanceId),
      };
  }
  return undefined;
}

/**
 * Triggered abilities the card gains from active statics ("Attached Clash
 * card gets, \"Trigger - Attack: …\"") — continuous while the granting static
 * (for example a Weapon's while-attached grant) stays active.
 */
export function grantedTriggerAbilities(state: MatchState, cardId: string): readonly AcAbility[] {
  const found: AcAbility[] = [];
  for (const view of activeStaticAbilities(state)) {
    const grant = view.ability.grantAbility;
    if (!grant || grant.ability.kind !== "triggered") continue;
    if (!staticGrantSurvivesSuppression(state, cardId, view)) continue;
    if (!staticModTargetsCard(state, view, cardId)) continue;
    found.push({
      ...grant.ability,
      grantedBy: view.source.instanceId,
      oncePerTurnKey: `grant:${oncePerTurnObjectKey(view.source, view.grantId ?? view.abilityIndex)}:${grant.ability.oncePerTurnKey ?? ""}`,
    });
  }
  for (const mod of unsuppressedGrantedMods(state, cardId)) {
    if (mod.grantedAbility?.kind === "triggered")
      found.push({
        ...mod.grantedAbility,
        oncePerTurnKey: `temporary:${mod.grantedAbilityId ?? state.cards[cardId].temporaryMods.indexOf(mod)}:${mod.grantedAbility.oncePerTurnKey ?? ""}`,
      });
  }
  return found;
}

/** Activated abilities granted by active statics, then temporary mods. */
export function grantedActivatedAbilities(state: MatchState, cardId: string): readonly AcAbility[] {
  const found: AcAbility[] = [];
  for (const view of activeStaticAbilities(state)) {
    const grant = view.ability.grantAbility;
    if (
      grant?.ability.kind === "activated" &&
      staticGrantSurvivesSuppression(state, cardId, view) &&
      staticModTargetsCard(state, view, cardId)
    ) {
      found.push({
        ...grant.ability,
        grantedBy: view.source.instanceId,
        oncePerTurnKey: `grant:${oncePerTurnObjectKey(view.source, view.grantId ?? view.abilityIndex)}:${grant.ability.oncePerTurnKey ?? ""}`,
      });
    }
  }
  for (const mod of unsuppressedGrantedMods(state, cardId)) {
    if (mod.grantedAbility?.kind === "activated")
      found.push({
        ...mod.grantedAbility,
        oncePerTurnKey: `temporary:${mod.grantedAbilityId ?? state.cards[cardId].temporaryMods.indexOf(mod)}:${mod.grantedAbility.oncePerTurnKey ?? ""}`,
      });
  }
  return found;
}

/** Native activateAbility indices include all printed slots, followed by active grants. */
export function abilitiesForActivation(state: MatchState, cardId: string): readonly AcAbility[] {
  return [
    ...abilitiesOf(getDefinition(state, cardId)),
    ...grantedActivatedAbilities(state, cardId),
  ];
}

/**
 * Portal activation lockout ("Until the start of your next turn, the Portal can't be activated").
 */
export function isPortalSuppressed(state: MatchState, playerId: PlayerId): boolean {
  return (
    Object.values(state.cards).some((card) =>
      card.temporaryMods.some((mod) => mod.suppressPortal),
    ) ||
    activeStaticAbilities(state).some(
      ({ source, ability }) => source.controller !== playerId && ability.prohibitOpponentPortal,
    )
  );
}

/**
 * "If the Portal is closed, Contenders can't attack or be engaged": any
 * active contenderLockout static locks every Contender out of attacking
 * and being engaged.
 */
export function isContenderLockedOut(state: MatchState, cardId: string): boolean {
  const definition = getDefinition(state, cardId);
  if (definition.cardType !== "contender") return false;
  return activeStaticAbilities(state).some(
    (view) => view.ability.kind === "static" && view.ability.contenderLockout !== undefined,
  );
}

/**
 * Whether any active static prevents this damage on the card ("can't be
 * dealt non-clash damage").
 */
export function isDamagePrevented(
  state: MatchState,
  cardId: string,
  damageType: "clash" | "non-clash",
): boolean {
  const card = state.cards[cardId];
  if (
    card?.temporaryMods.some(
      (mod) => mod.prevent !== undefined && (mod.prevent === "any" || mod.prevent === damageType),
    )
  ) {
    return true;
  }
  for (const view of activeStaticAbilities(state)) {
    const prevention = view.ability.preventDamage;
    if (!prevention) continue;
    if (prevention.damageType !== "any" && prevention.damageType !== damageType) continue;
    if (staticModTargetsCard(state, view, cardId)) return true;
  }
  return false;
}

/**
 * Resolve "self" for a source: an attached Weapon's self is its host
 * (rules 305.5, 703.2); otherwise the source itself.
 */
function selfIdFor(state: MatchState, source: RuntimeCard): string {
  return source.attachedTo ?? source.instanceId;
}

// Stat/keyword queries need membership for one card, not a full-board target
// list. Re-evaluate that card directly so queries reflect current mutable state.
function staticModTargetsCard(state: MatchState, view: StaticAbilityView, cardId: string): boolean {
  const { source, ability } = view;
  if (
    !ability.statMod &&
    !ability.grantKeyword &&
    !ability.grantAbility &&
    !ability.preventDamage &&
    !ability.banishOnLeave
  ) {
    return false;
  }
  const target =
    ability.statMod?.target ??
    ability.grantKeyword?.target ??
    ability.grantAbility?.target ??
    ability.preventDamage?.target ??
    ability.banishOnLeave?.target;
  if (!target) return false;
  if (target.type === "self") return selfIdFor(state, source) === cardId;
  if (target.type === "source") return source.instanceId === cardId;
  if (target.type === "contender") {
    const players: PlayerId[] =
      target.controller === "friendly"
        ? [source.controller]
        : target.controller === "opponent"
          ? [opponentOf(source.controller)]
          : ["player-one", "player-two"];
    return players.some((playerId) => getContender(state, playerId).instanceId === cardId);
  }
  if (target.type === "card") {
    const candidate = state.cards[cardId];
    if (!candidate) return false;
    if (!matchesFirstClashPlay(state, candidate, target.firstClashPlayed)) return false;
    if (target.planets && !hasPlanet(state, candidate, target.planets)) return false;
    if (
      target.planetOrAffiliation &&
      !hasPlanet(state, candidate, [target.planetOrAffiliation.planet]) &&
      !hasAffiliationForEffect(state, candidate, source.controller, [
        target.planetOrAffiliation.affiliation,
      ])
    )
      return false;
    if (target.excludePlanets && hasPlanet(state, candidate, target.excludePlanets)) return false;
    if (target.beingPlayed && !isCardBeingPlayed(state, candidate.instanceId)) return false;
    if (target.activating && !isTrapBeingActivated(state, candidate.instanceId)) return false;
    if (target.nonToken && candidate.isToken) return false;
    if (target.tokenOnly && !candidate.isToken) return false;
    if (!matchesCounterRequirements(candidate, target)) return false;
    if (target.enteredPlayThisTurn && candidate.enteredPlayOnTurn !== state.turnNumber)
      return false;
    if (!hasWeaponAttachments(state, cardId, target)) return false;
    if (target.excludeSelf && candidate.instanceId === source.instanceId) return false;
    if (target.controller === "friendly" && candidate.controller !== source.controller) {
      return false;
    }
    if (
      target.controller === "opponent" &&
      candidate.controller !== opponentOf(source.controller)
    ) {
      return false;
    }
    if (target.zones && !target.zones.includes(candidate.zone)) return false;
    if (
      target.attacking !== undefined &&
      (state.clash?.attackerId === candidate.instanceId) !== target.attacking
    )
      return false;
    if (
      target.beingAttacked !== undefined &&
      (state.clash?.targetId === candidate.instanceId) !== target.beingAttacked
    )
      return false;
    if (
      target.defending !== undefined &&
      isClashDefender(state, candidate.instanceId) !== target.defending
    )
      return false;
    if (
      target.attackingOrDefending &&
      state.clash?.attackerId !== candidate.instanceId &&
      !isClashDefender(state, candidate.instanceId)
    )
      return false;
    if (target.unattached && candidate.attachedTo !== undefined) return false;
    if (
      target.attached &&
      (!candidate.attachedTo ||
        !state.cards[candidate.attachedTo] ||
        !isInPlayZone(state.cards[candidate.attachedTo]))
    )
      return false;
    if (target.attachedTo) {
      const host = candidate.attachedTo ? state.cards[candidate.attachedTo] : undefined;
      if (
        !host ||
        !isInPlayZone(host) ||
        !resolveEffectTargets(state, target.attachedTo, {
          state,
          playerId: source.controller,
          sourceId: source.instanceId,
        }).includes(host.instanceId)
      )
        return false;
    }
    if (target.status === "ready" && !candidate.ready) return false;
    if (target.status === "engaged" && candidate.ready) return false;
    if (
      target.sentThisTurn &&
      (candidate.zone !== "oblivion" ||
        state.sentObjectsThisTurn?.[candidate.instanceId] !== (candidate.objectVersion ?? 0))
    )
      return false;
    if (
      target.discardedThisTurn &&
      (candidate.zone !== "oblivion" ||
        state.discardedObjectsThisTurn[candidate.instanceId] !== (candidate.objectVersion ?? 0))
    )
      return false;
    const definition = getDefinition(state, candidate.instanceId);
    if (
      target.exactNames &&
      !target.exactNames.some((name) => name.toLowerCase() === definition.name.toLowerCase())
    )
      return false;
    if (
      target.characterName !== undefined &&
      !matchesCharacterName(definition, target.characterName)
    )
      return false;
    if (
      target.excludeCharacterName !== undefined &&
      matchesCharacterName(definition, target.excludeCharacterName)
    )
      return false;
    if (
      target.characterNames !== undefined &&
      !target.characterNames.some((name) => matchesCharacterName(definition, name))
    )
      return false;
    if (target.cardTypes && !runtimeMatchesTypes(state, candidate, target.cardTypes)) return false;
    if (
      target.nameIncludes !== undefined &&
      !definition.name.toLowerCase().includes(target.nameIncludes.toLowerCase())
    ) {
      return false;
    }
    if (
      target.excludeAffiliations &&
      hasAffiliationForEffect(state, candidate, source.controller, target.excludeAffiliations)
    )
      return false;
    if (
      target.affiliations &&
      !hasAffiliationForEffect(state, candidate, source.controller, target.affiliations)
    )
      return false;
    if (
      target.excludeSubtypes &&
      runtimeMatchesSubtypes(state, candidate, target.excludeSubtypes)
    ) {
      return false;
    }
    if (target.subtypes && !runtimeMatchesSubtypes(state, candidate, target.subtypes)) return false;
    if (target.colors && !target.colors.some((color) => definition.colors.includes(color))) {
      return false;
    }
    if (
      target.symbols !== undefined &&
      !target.symbols.some((symbol) => (definition.symbols ?? []).includes(symbol))
    ) {
      return false;
    }
    if (
      target.keywords &&
      !target.keywords.some((keyword) =>
        effectiveKeywords(state, candidate.instanceId).includes(keyword),
      )
    ) {
      return false;
    }
    if (target.attachedToContender) {
      const contenderCard = state.cards[state.players[source.controller].contenderId];
      if (!contenderCard || candidate.attachedTo !== contenderCard.instanceId) return false;
    }
    if (target.hasGraftedWeapon && !graftsOn(state, cardId).length) return false;
    if (target.hasAttachedWeapon || target.hasNonTokenWeapon || target.hasTokenWeapon) {
      const hasWeapon = Object.values(state.cards).some((attached) => {
        if (
          attached.attachedTo !== candidate.instanceId ||
          (target.hasNonTokenWeapon && attached.isToken) ||
          (target.hasTokenWeapon && !attached.isToken)
        )
          return false;
        const attachedDefinition = getDefinition(state, attached.instanceId);
        return (
          attachedDefinition.cardType === "accessory" &&
          (attachedDefinition.subtype === "weapon" ||
            attachedDefinition.subtype === "contender-weapon")
        );
      });
      if (!hasWeapon) return false;
    }
    return true;
  }
  return false;
}

function statAmountValue(
  state: MatchState,
  cardId: string,
  amount: AcStatAmount | AcCountAmount | AcDamageDealtAmount | undefined,
  targetCard: RuntimeCard | undefined,
  sourceController: PlayerId,
): number {
  if (amount === undefined) return 0;
  if (typeof amount === "number") return amount;
  if ("perCounter" in amount) {
    return (targetCard?.counters[amount.perCounter] ?? 0) * (amount.times ?? 1);
  }
  if (amount.type === "keywordCount") return effectiveKeywords(state, cardId).length;
  if (amount.type === "nonClashDamageDealtThisTurn") {
    // Unscoped card text counts actual non-clash damage dealt by both players.
    if (amount.controller === "any") {
      return Object.values(state.nonClashDamageDealtByPlayer).reduce(
        (sum, dealt) => sum + dealt,
        0,
      );
    }
    const who =
      amount.controller === "active"
        ? state.activePlayer
        : amount.controller === "friendly"
          ? sourceController
          : amount.controller === "opponent"
            ? opponentOf(sourceController)
            : undefined;
    if (who === undefined) return 0;
    return state.nonClashDamageDealtByPlayer[who] ?? 0;
  }
  if ("target" in amount) {
    // "for each <card matching selector>": live count, scoped to the
    // selector's zones and the controller relative to the static's source.
    const spec = amount.target;
    if (spec.type !== "card") return 0;
    const controller =
      spec.controller === "friendly"
        ? sourceController
        : spec.controller === "opponent"
          ? opponentOf(sourceController)
          : undefined;
    const seen = new Set<string>();
    const count = Object.values(state.cards)
      .filter((candidate) => {
        if (controller !== undefined && candidate.controller !== controller) return false;
        if (spec.zones && !spec.zones.includes(candidate.zone)) return false;
        if (spec.faceDown !== undefined && spec.faceDown !== candidate.faceDown) return false;
        if (spec.status !== undefined && candidate.ready !== (spec.status === "ready"))
          return false;
        if (spec.excludeSelf && candidate.instanceId === cardId) return false;
        if (spec.tokenOnly && !candidate.isToken) return false;
        if (spec.nonToken && candidate.isToken) return false;
        if (
          spec.attached &&
          (!candidate.attachedTo ||
            !state.cards[candidate.attachedTo] ||
            !isInPlayZone(state.cards[candidate.attachedTo]))
        )
          return false;
        if (spec.attachedTo) {
          const host = candidate.attachedTo ? state.cards[candidate.attachedTo] : undefined;
          if (
            !host ||
            !isInPlayZone(host) ||
            !resolveEffectTargets(state, spec.attachedTo, {
              state,
              playerId: sourceController,
              sourceId: cardId,
            }).includes(host.instanceId)
          )
            return false;
        }
        if (!matchesCounterRequirements(candidate, spec)) return false;
        if (!hasWeaponAttachments(state, candidate.instanceId, spec)) return false;
        const definition = getDefinition(state, candidate.instanceId);
        if (
          spec.exactNames &&
          !spec.exactNames.some((name) => name.toLowerCase() === definition.name.toLowerCase())
        )
          return false;
        if (
          spec.characterName !== undefined &&
          !matchesCharacterName(definition, spec.characterName)
        )
          return false;
        if (
          spec.excludeCharacterName !== undefined &&
          matchesCharacterName(definition, spec.excludeCharacterName)
        )
          return false;
        if (
          spec.characterNames !== undefined &&
          !spec.characterNames.some((name) => matchesCharacterName(definition, name))
        )
          return false;
        if (
          spec.sentThisTurn &&
          (candidate.zone !== "oblivion" ||
            state.sentObjectsThisTurn?.[candidate.instanceId] !== (candidate.objectVersion ?? 0))
        )
          return false;
        if (
          spec.discardedThisTurn &&
          (candidate.zone !== "oblivion" ||
            state.discardedObjectsThisTurn[candidate.instanceId] !== (candidate.objectVersion ?? 0))
        )
          return false;
        if (spec.planets && !hasPlanet(state, candidate, spec.planets)) return false;
        if (
          spec.planetOrAffiliation &&
          !hasPlanet(state, candidate, [spec.planetOrAffiliation.planet]) &&
          !hasAffiliationForEffect(state, candidate, sourceController, [
            spec.planetOrAffiliation.affiliation,
          ])
        )
          return false;
        if (spec.excludePlanets && hasPlanet(state, candidate, spec.excludePlanets)) return false;
        if (
          spec.affiliations &&
          !hasAffiliationForEffect(state, candidate, sourceController, spec.affiliations)
        )
          return false;
        if (
          spec.excludeAffiliations &&
          hasAffiliationForEffect(state, candidate, sourceController, spec.excludeAffiliations)
        )
          return false;
        if (spec.subtypes && !runtimeMatchesSubtypes(state, candidate, spec.subtypes)) return false;
        if (spec.excludeSubtypes && runtimeMatchesSubtypes(state, candidate, spec.excludeSubtypes))
          return false;
        if (spec.cardTypes && !runtimeMatchesTypes(state, candidate, spec.cardTypes)) return false;
        if (spec.attachedToContender) {
          const contenderCard = state.cards[state.players[sourceController].contenderId];
          if (!contenderCard || candidate.attachedTo !== contenderCard.instanceId) return false;
        }
        if (
          spec.nameIncludes !== undefined &&
          !definition.name.toLowerCase().includes(spec.nameIncludes.toLowerCase())
        ) {
          return false;
        }
        if (
          amount.type === "count" &&
          amount.belowInitialStats &&
          !(
            effectiveDefense(state, candidate.instanceId) <
              initialDefense(state, candidate.instanceId) ||
            effectiveAttack(state, candidate.instanceId) <
              initialAttack(state, candidate.instanceId)
          )
        ) {
          return false;
        }
        if (amount.distinctNames) {
          const name = constructedName(definition.name);
          if (seen.has(name)) return false;
          seen.add(name);
        }
        return true;
      })
      .reduce(
        (total, candidate) =>
          total +
          (amount.initialCost
            ? initialResourceCost(state, candidate.instanceId)
            : amount.counter
              ? (candidate.counters[amount.counter] ?? 0)
              : 1),
        0,
      );
    return Math.min(Math.floor(count * (amount.times ?? 1)), amount.max ?? Infinity);
  }
  return 0;
}

const evaluatingStaticModifiers = new WeakMap<MatchState, Set<string>>();

function sumStaticMods(
  state: MatchState,
  cardId: string,
  pick: (mod: {
    attack?: AcStatAmount | AcCountAmount | AcDamageDealtAmount;
    defense?: AcStatAmount | AcCountAmount | AcDamageDealtAmount;
  }) => AcStatAmount | AcCountAmount | AcDamageDealtAmount | undefined,
): number {
  const targetCard = state.cards[cardId];
  return activeStaticAbilities(state).reduce((total, view) => {
    if (!view.ability.statMod) return total;
    if (!staticModTargetsCard(state, view, cardId)) return total;
    const key = `${view.source.instanceId}#${view.abilityIndex}:${cardId}`;
    const evaluating = evaluatingStaticModifiers.get(state) ?? new Set<string>();
    evaluatingStaticModifiers.set(state, evaluating);
    if (evaluating.has(key)) return total;
    evaluating.add(key);
    let value: number;
    try {
      value = statAmountValue(
        state,
        cardId,
        pick(view.ability.statMod),
        targetCard,
        view.source.controller,
      );
    } finally {
      evaluating.delete(key);
      if (!evaluating.size) evaluatingStaticModifiers.delete(state);
    }
    if (value > 0 && clashStatIncreasesPrevented(state, cardId)) return total;
    // Rule 704.20b - Fortitude blocks reductions from opponent-controlled effects.
    if (
      value < 0 &&
      targetCard &&
      effectiveKeywords(state, cardId).includes("fortitude") &&
      view.source.controller !== targetCard.controller
    ) {
      return total;
    }
    return total + value;
  }, 0);
}

// 119.2e.1 and 704.32c. The attached card gets the bonus only while
// the Tempered permanent remains attached and retains its abilities.
function temperAttack(state: MatchState, hostId: string) {
  return Object.values(state.cards)
    .filter(
      (card) =>
        card.attachedTo === hostId &&
        (card.counters.temper ?? 0) > 0 &&
        isInPlayZone(card) &&
        !isSuppressed(state, card.instanceId),
    )
    .reduce((sum, card) => sum + card.counters.temper, 0);
}

export function effectiveAttack(state: MatchState, cardId: string): number {
  const card = state.cards[cardId];
  if (!card) return 0;
  // Rule 604.7: the last setting replaces earlier one-shot modifications.
  // Later modifications and continuing statics then apply to that value.
  let setIndex = card.temporaryMods.length - 1;
  while (setIndex >= 0 && !card.temporaryMods[setIndex].setAttack) setIndex -= 1;
  const setMod = card.temporaryMods[setIndex];
  const printed = setMod ? (setMod.attack ?? 0) : initialAttack(state, cardId);
  const temporary = card.temporaryMods
    .slice(setIndex + 1)
    .reduce((total, mod) => total + (mod.setAttack ? 0 : (mod.attack ?? 0)), 0);
  return (
    printed +
    temporary +
    temperAttack(state, cardId) +
    sumStaticMods(state, cardId, (mod) => mod.attack)
  );
}

/** Can be negative after debuffs; defeat triggers at zero or less (303.5). */
export function effectiveDefense(state: MatchState, cardId: string): number {
  const card = state.cards[cardId];
  if (!card) return 0;
  let setIndex = card.temporaryMods.length - 1;
  while (setIndex >= 0 && !card.temporaryMods[setIndex].setDefense) setIndex -= 1;
  const setMod = card.temporaryMods[setIndex];
  const printed = setMod ? (setMod.defense ?? 0) : initialDefense(state, cardId);
  const temporary = card.temporaryMods
    .slice(setIndex + 1)
    .reduce((total, mod) => total + (mod.setDefense ? 0 : (mod.defense ?? 0)), 0);
  return (
    printed +
    temporary +
    sumStaticMods(state, cardId, (mod) => mod.defense) -
    card.clashDamage -
    card.phaseDamage
  );
}

export function effectiveKeywords(state: MatchState, cardId: string): AcKeyword[] {
  return computeKeywords(state, cardId, true);
}

/** Resolve only local keywords along each edge. A Graft can supply
 * Resonance to its host. Resonance itself never propagates to peers. */
function clashKeywordDonors(state: MatchState, cardId: string): RuntimeCard[] {
  const recipient = state.cards[cardId];
  if (!recipient || !isInPlayZone(recipient) || hostSuppression(state, cardId)) return [];
  const donors = new Set(graftsOn(state, cardId));
  const statics = activeStaticAbilities(state);
  const allClash = statics.some(
    ({ source, ability }) => source.instanceId === cardId && ability.shareClashKeywords,
  );
  const grantsResonance = statics.some(
    (view) => view.ability.grantKeyword?.keyword === "resonance",
  );
  const live = Object.values(state.cards).filter(isInPlayZone);
  const resonant = new Set<string>();
  for (const card of live) {
    const face = state.definitions[card.definitionId];
    if (
      allClash &&
      card.instanceId !== cardId &&
      card.zone === "clash" &&
      !card.attachedTo &&
      face.cardType === "clash"
    )
      donors.add(card);
    if (
      !grantsResonance &&
      !("keywords" in face && face.keywords?.includes("resonance")) &&
      !card.temporaryMods.some((m) => m.keyword === "resonance")
    )
      continue;
    if (!computeKeywords(state, card.instanceId, false).includes("resonance")) continue;
    if (card.instanceId !== cardId && card.controller === recipient.controller)
      resonant.add(card.instanceId);
    if (
      card.attachedTo &&
      card.attachedTo !== cardId &&
      isGrafted(state, card) &&
      state.cards[card.attachedTo]?.controller === recipient.controller &&
      !hostSuppression(state, card.attachedTo)
    )
      resonant.add(card.attachedTo);
  }
  // With no active Resonance there is no need to evaluate the planet
  // selector at all. In particular do not scan every other host for Grafts.
  if (resonant.size && hasPlanet(state, recipient, ["Synthoria"])) {
    for (const source of live) {
      if (source === recipient) continue;
      if (
        resonant.has(source.instanceId) ||
        (source.attachedTo && resonant.has(source.attachedTo) && isGrafted(state, source))
      )
        donors.add(source);
    }
  }
  return [...donors];
}

function computeKeywords(state: MatchState, cardId: string, includeSharing: boolean): AcKeyword[] {
  const card = state.cards[cardId];
  if (!card) return [];
  const suppressed = isSuppressed(state, cardId);
  const definition = getDefinition(state, cardId);
  // 408.4a-b: Resource Zone cards are blank except for color and Bound.
  if (card.zone === "resource")
    return "keywords" in definition && definition.keywords?.includes("bound") ? ["bound"] : [];
  if (blanksHostKeywords(state, cardId))
    return "keywords" in definition && definition.keywords?.includes("exclusive")
      ? ["exclusive"]
      : [];
  // 704.7f: printed Exclusive cannot be removed or negated by effects.
  const printed =
    definition.cardType === "clash" ||
    definition.cardType === "clashground" ||
    definition.cardType === "action" ||
    (definition.cardType === "accessory" && definition.subtype !== "trap")
      ? (definition.keywords ?? []).filter((keyword) => !suppressed || keyword === "exclusive")
      : [];
  // A numbered value also declares that numbered ability; authored fixtures
  // need not repeat the same keyword in two independent fields.
  const face = state.definitions[card.definitionId];
  const numbered =
    !suppressed && face.cardType === "clash"
      ? numberedKinds.filter((keyword) => (face.keywordValues?.[keyword] ?? 0) > 0)
      : [];
  const temporary = unsuppressedGrantedMods(state, cardId)
    .map((mod) => mod.keyword)
    .filter((keyword): keyword is AcKeyword => keyword !== undefined);
  const granted = activeStaticAbilities(state).flatMap((view) => {
    if (!view.ability.grantKeyword) return [];
    if (!staticGrantSurvivesSuppression(state, cardId, view)) return [];
    if (!staticModTargetsCard(state, view, cardId)) return [];
    if (
      card.temporaryMods.some(
        (mod) =>
          mod.prohibitKeyword === view.ability.grantKeyword?.keyword &&
          !mod.retainedStaticKeywordGrants?.includes(staticGrantKey(view)),
      )
    )
      return [];
    return [view.ability.grantKeyword.keyword];
  });
  // "(Alpha symbol) Clash cards lose Flight and can't get Flight": strip
  // every keyword the card carries that an active stripKeyword static names.
  const stripped = new Set<AcKeyword>(
    card.temporaryMods.flatMap((mod) => (mod.stripKeyword ? [mod.stripKeyword] : [])),
  );
  for (const view of activeStaticAbilities(state)) {
    const strip = view.ability.stripKeyword;
    if (!strip) continue;
    if (
      staticModTargetsForField(state, view, strip.target).includes(cardId) &&
      canLoseAbilities(state, cardId)
    ) {
      stripped.add(strip.keyword);
    }
  }
  const shared = includeSharing
    ? clashKeywordDonors(state, cardId).flatMap((donor) =>
        computeKeywords(state, donor.instanceId, false).filter(
          (keyword) =>
            (keyword !== "resonance" ||
              donor.attachedTo === cardId ||
              activeStaticAbilities(state).some(
                (view) => view.source.instanceId === cardId && view.ability.shareClashKeywords,
              )) &&
            !card.temporaryMods.some(
              (mod) =>
                mod.prohibitKeyword === keyword &&
                !mod.retainedSharedKeywordDonors?.includes(
                  `${donor.instanceId}@${donor.objectVersion ?? 0}`,
                ),
            ),
        ),
      )
    : [];
  return Array.from(
    new Set<AcKeyword>([...printed, ...numbered, ...temporary, ...granted, ...shared]),
  ).filter((keyword) =>
    keyword === "exclusive" ? printed.includes("exclusive") : !stripped.has(keyword),
  );
}

/**
 * Resolve an arbitrary static target field (stripKeyword and friends) the
 * same way statMod targets resolve, relative to the static's source.
 */
function staticModTargetsForField(
  state: MatchState,
  view: StaticAbilityView,
  target: AcTarget,
): string[] {
  const source = view.source;
  if (target.type === "self") return [selfIdFor(state, source)];
  if (target.type === "source") return [source.instanceId];
  if (target.type !== "card") return [];
  return Object.values(state.cards)
    .filter((candidate) => {
      if (target.controller === "friendly" && candidate.controller !== source.controller) {
        return false;
      }
      if (
        target.controller === "opponent" &&
        candidate.controller !== opponentOf(source.controller)
      ) {
        return false;
      }
      if (target.excludeSelf && candidate.instanceId === source.instanceId) return false;
      if (target.zones && !target.zones.includes(candidate.zone)) return false;
      const definition = getDefinition(state, candidate.instanceId);
      if (target.cardTypes && !target.cardTypes.includes(definition.cardType)) return false;
      if (
        target.affiliations &&
        !hasAffiliationForEffect(state, candidate, source.controller, target.affiliations)
      )
        return false;
      return true;
    })
    .map((card) => card.instanceId);
}

/** Rule 305.10: the printed card may raise its Weapon attachment limit. */
export function weaponAttachmentLimit(state: MatchState, hostId: string): number {
  const hostDefinition = getDefinition(state, hostId);
  const limits = activeStaticAbilities(state)
    .filter((view) =>
      view.ability.clashWeaponLimitTarget
        ? hostDefinition.cardType === "clash" &&
          staticModTargetsForField(state, view, view.ability.clashWeaponLimitTarget).includes(
            hostId,
          )
        : view.source.instanceId === hostId || view.source.attachedTo === hostId,
    )
    .map((view) =>
      hostDefinition.cardType === "contender"
        ? (view.ability.contenderWeaponLimit ?? 1)
        : view.ability.clashWeaponLimit === "unlimited"
          ? Infinity
          : (view.ability.clashWeaponLimit ?? 1),
    );
  return Math.max(1, ...limits);
}

/** Badge grants extra non-token capacity, while ordinary slots may hold any Weapon. */
export function canAddWeaponAttachment(
  state: MatchState,
  hostId: string,
  weaponId: string,
  incomingSlots = 0,
): boolean {
  const weapon = state.cards[weaponId];
  if (!weapon) return false;
  if (
    weapon.temporaryMods.some(
      ({ attachmentHostLock: lock }) =>
        lock && (lock.id !== hostId || lock.version !== (state.cards[hostId]?.objectVersion ?? 0)),
    )
  )
    return false;
  const attached = Object.values(state.cards).filter(
    (card) =>
      card.instanceId !== weaponId &&
      card.attachedTo === hostId &&
      !isAttachedEmpowerment(state, card),
  );
  if (
    attached.length &&
    activeStaticAbilities(state).some(
      (view) =>
        (view.source.instanceId === hostId || view.source.attachedTo === hostId) &&
        view.ability.distinctContenderWeapons,
    ) &&
    attached.some(
      (card) =>
        constructedName(getDefinition(state, card.instanceId).name) ===
        constructedName(getDefinition(state, weaponId).name),
    )
  )
    return false;
  if (
    activeStaticAbilities(state).some(
      (view) => view.source.instanceId === hostId && view.ability.unlimitedWeaponAttachments,
    )
  )
    return true;
  const base =
    incomingSlots +
    weaponAttachmentLimit(state, hostId) +
    activeStaticAbilities(state).reduce(
      (sum, view) =>
        sum +
        (view.source.attachedTo === hostId || view.source.instanceId === hostId
          ? (view.ability.additionalWeaponAttachments ?? 0)
          : 0),
      0,
    );
  const extra = activeStaticAbilities(state).reduce(
    (total, view) =>
      view.source.attachedTo === hostId
        ? total + Math.max(0, view.ability.additionalNonTokenWeaponAttachments ?? 0)
        : total,
    0,
  );
  const namedGrants = activeStaticAbilities(state).flatMap((view) =>
    view.source.attachedTo === hostId && view.ability.additionalNamedWeaponAttachments
      ? [view.ability.additionalNamedWeaponAttachments]
      : [],
  );
  // Match extra slots by name. A Javelin slot never increases unrelated capacity.
  const assignment = [...attached, weapon];
  const namedSlots = namedGrants.flatMap((grant) =>
    Array.from({ length: grant.amount }, () => grant.names),
  );
  const fit = (
    remaining: readonly RuntimeCard[],
    slots: readonly (readonly string[])[],
  ): boolean => {
    if (remaining.length <= base + extra)
      return remaining.filter((card) => card.isToken).length <= base;
    if (!slots.length) return false;
    return remaining.some(
      (card, index) =>
        slots[0].some((name) => getDefinition(state, card.instanceId).name.includes(name)) &&
        fit(
          remaining.filter((_, i) => i !== index),
          slots.slice(1),
        ),
    );
  };
  if (namedSlots.length) return fit(assignment, namedSlots);
  return (
    attached.length < base + extra &&
    (!weapon.isToken || attached.filter((card) => card.isToken).length < base)
  );
}

/** 101.2, 703.6: a resolved cannot-send effect also restricts costs and Necrotic. */
/** A prohibition on leaving play also blocks non-send moves and costs. */
export function cannotLeavePlay(state: MatchState, card: RuntimeCard): boolean {
  return (
    isInPlayZone(card) &&
    abilitiesOf(getDefinition(state, card.instanceId)).some(
      (a) => a.kind === "static" && a.cannotLeavePlay,
    ) &&
    !isSuppressed(state, card.instanceId)
  );
}

export function canSendToOblivion(state: MatchState, cardId: string): boolean {
  const card = state.cards[cardId];
  return (
    !!card &&
    !cannotLeavePlay(state, card) &&
    !isAttachedEmpowerment(state, card) &&
    !card.temporaryMods.some((mod) => mod.preventSendingToOblivion)
  );
}

/** Appendix A: declared obstructors replace the attacked card as defenders. */
export function isClashDefender(state: MatchState, cardId: string): boolean {
  const clash = state.clash;
  return (
    !!clash &&
    (clash.obstructors.length > 0 ? clash.obstructors.includes(cardId) : clash.targetId === cardId)
  );
}

/** 101.2: a card effect that prohibits attacking also applies to a replacement defender. */
export function isAttackProhibitedByEffect(
  state: MatchState,
  attackerId: string,
  targetId: string,
): boolean {
  if (state.cards[targetId]?.temporaryMods.some((mod) => mod.preventBeingAttacked)) return true;
  const attacker = getDefinition(state, attackerId);
  return activeStaticAbilities(state).some((view) => {
    const guard = view.ability.attackGuard;
    return (
      !!guard &&
      (guard.restrictAffiliations.length === 0 ||
        matchesAffiliation(attacker, guard.restrictAffiliations)) &&
      resolveEffectTargets(state, guard.target, {
        state,
        playerId: view.source.controller,
        sourceId: view.source.instanceId,
      }).includes(targetId)
    );
  });
}

/** 704.29b. Bonus only for a Dragon being revealed for Wrath. */
export function wrathCostBonus(state: MatchState): number {
  return activeStaticAbilities(state).reduce(
    (sum, view) => sum + (view.ability.wrathDragonCostBonus ?? 0),
    0,
  );
}

export function specificResourceCost(state: MatchState, cardId: string): number {
  const face = getDefinition(state, cardId);
  return face.cardType === "contender"
    ? 0
    : Object.values(face.cost.pips ?? {}).reduce((sum, n) => sum + n, 0);
}

/** 107.3a/f: declared X counts in Standby and is zero in other zones. */
export function initialResourceCost(state: MatchState, cardId: string): number {
  const definition = getDefinition(state, cardId);
  if (!("cost" in definition)) return 0;
  const item =
    state.cards[cardId]?.zone === "standby"
      ? state.standby.find((item) => item.cardId === cardId && !item.trapActivation)
      : undefined;
  return definition.cost.total + (definition.cost.x ? (item?.xValue ?? 0) : 0);
}

/** 601/708.3a: a copy or an activated Trap is not a card being played. */
export function isCardBeingPlayed(state: MatchState, cardId: string): boolean {
  const card = state.cards[cardId];
  return (
    !!card &&
    card.zone === "standby" &&
    !card.isActionCopy &&
    state.standby.some((item) => item.cardId === cardId && !item.trapActivation)
  );
}

/** 304.10/704.17j: an activated Trap stays in its zone while its effects await resolution. */
export function isTrapBeingActivated(state: MatchState, cardId: string): boolean {
  const card = state.cards[cardId];
  return (
    !!card &&
    state.standby.some(
      (item) =>
        item.trapActivation &&
        item.cardId === cardId &&
        (item.sourceObjectVersion === undefined ||
          item.sourceObjectVersion === (card.objectVersion ?? 0)),
    )
  );
}
