import { enqueue } from "./resolution.ts";
import { allCards, getCard } from "@tcg/star-wars-unlimited-cards";
import type {
  SwuAbility,
  SwuCardDefinition,
  SwuComparison,
  SwuCondition,
  SwuController,
  SwuEffect,
  SwuKeyword,
  SwuTarget,
} from "@tcg/star-wars-unlimited-types";
import type { MatchState, PlayerId, RuntimeCard, RuntimePlayer } from "./types.ts";

export interface DeckConfig {
  readonly baseId: string;
  readonly leaderId: string;
  readonly deckIds: readonly string[];
}

export interface CreateMatchOptions {
  readonly id: string;
  readonly players: Record<PlayerId, { readonly name: string; readonly deck: DeckConfig }>;
  readonly firstPlayer?: PlayerId;
  readonly seed?: number;
}

function createRuntimeCard(
  definition: SwuCardDefinition,
  owner: PlayerId,
  zone: RuntimeCard["zone"],
  index: number,
  overrides: Partial<Omit<RuntimeCard, "instanceId" | "definitionId" | "owner">> = {},
): RuntimeCard {
  return {
    instanceId: `${owner}-${index}`,
    definitionId: definition.id,
    owner,
    controller: owner,
    zone,
    exhausted: false,
    playedThisPhase: false,
    damage: 0,
    experience: 0,
    shield: 0,
    upgrades: [],
    capturedCards: [],
    temporaryPower: 0,
    temporaryHp: 0,
    keywords: [...(definition.keywords ?? [])],
    traits: [...(definition.traits ?? [])],
    ...overrides,
  };
}

function createPlayer(
  id: PlayerId,
  name: string,
  deck: DeckConfig,
  firstPlayer: PlayerId,
): RuntimePlayer {
  return {
    id,
    name,
    baseId: deck.baseId,
    leaderId: deck.leaderId,
    resources: 0,
    readyResources: 0,
    hasInitiative: id === firstPlayer,
    passed: false,
    force: 0,
    credits: 0,
    advantage: 0,
  };
}

export function createInitialState(options: CreateMatchOptions): MatchState {
  const firstPlayer = options.firstPlayer ?? "player-one";
  const definitions = Object.fromEntries(allCards.map((card) => [card.id, card])) as Record<
    string,
    SwuCardDefinition
  >;
  const cards: Record<string, RuntimeCard> = {};
  let nextInstanceNumber = 1;

  for (const playerId of ["player-one", "player-two"] as const) {
    const deck = options.players[playerId].deck;
    for (const [definitionId, zone] of [
      [deck.baseId, "base"],
      [deck.leaderId, "leader"],
      ...deck.deckIds.map((id) => [id, "deck"] as const),
    ] as const) {
      const definition = definitions[definitionId] ?? getCard(definitionId);
      const card = createRuntimeCard(definition, playerId, zone, nextInstanceNumber++);
      cards[card.instanceId] = card;
    }
  }

  const state: MatchState = {
    setupStep: options.firstPlayer ? "openingHands" : "initiative",
    id: options.id,
    cards,
    randomState: options.seed ?? crypto.getRandomValues(new Uint32Array(1))[0],
    definitions,
    players: {
      "player-one": createPlayer(
        "player-one",
        options.players["player-one"].name,
        options.players["player-one"].deck,
        firstPlayer,
      ),
      "player-two": createPlayer(
        "player-two",
        options.players["player-two"].name,
        options.players["player-two"].deck,
        firstPlayer,
      ),
    },
    activePlayer: firstPlayer,
    phase: "setup",
    pendingChoices: [],
    delayedEffects: [],
    moveLog: [],
    phaseHistory: {
      unitsDefeatedByController: {
        "player-one": 0,
        "player-two": 0,
      },
    },
    nextInstanceNumber,
    nextChoiceNumber: 1,
    nextLogNumber: 1,
  };
  if (!options.firstPlayer) {
    state.activePlayer = randomIndex(state, 2) === 0 ? "player-one" : "player-two";
    state.players[firstPlayer].hasInitiative = false;
  }
  return state;
}

export function registerDefinition(
  state: MatchState,
  definition: SwuCardDefinition,
): SwuCardDefinition {
  state.definitions[definition.id] = definition;
  return definition;
}

export function addCardToState(
  state: MatchState,
  definition: SwuCardDefinition | string,
  owner: PlayerId,
  zone: RuntimeCard["zone"],
  overrides: Partial<Omit<RuntimeCard, "instanceId" | "definitionId" | "owner">> = {},
): RuntimeCard {
  const resolvedDefinition =
    typeof definition === "string"
      ? (state.definitions[definition] ?? getCard(definition))
      : registerDefinition(state, definition);
  if (!state.definitions[resolvedDefinition.id]) {
    state.definitions[resolvedDefinition.id] = resolvedDefinition;
  }
  const card = createRuntimeCard(
    resolvedDefinition,
    owner,
    zone,
    state.nextInstanceNumber++,
    overrides,
  );
  state.cards[card.instanceId] = card;
  return card;
}

export function deployed(card: RuntimeCard) {
  return card.zone === "groundArena" || card.zone === "spaceArena";
}

export function visibleAbility(card: RuntimeCard, ability: SwuAbility) {
  if (!ability.face) return true;
  if (ability.face === "leaderUnit") return deployed(card);
  return card.zone === "leader" && (ability.face === "leaderBack") === !!card.flipped;
}

export function activeAspects(state: MatchState, card: RuntimeCard) {
  const def = getDefinition(state, card.instanceId);
  return (
    (deployed(card) || card.flipped ? (def.backSideAspects ?? def.aspects) : def.aspects) ?? []
  );
}

export function activeTitle(state: MatchState, card: RuntimeCard) {
  const definition = getDefinition(state, card.instanceId);
  return deployed(card) || card.flipped
    ? (definition.backSideTitle ?? definition.title)
    : definition.title;
}

// CR 8.29. The same unique card can be a unit or an attachment.
// Ignore facedown resources, and compare the current name and subtitle,
// not a printing ID or the first part of the name alone.
function uniqueIdentity(state: MatchState, card: RuntimeCard) {
  const definition = getDefinition(state, card.instanceId);
  if (!definition.unique || !isConstantSourceActive(card)) return undefined;
  const subtitle =
    deployed(card) || card.flipped
      ? (definition.backSideSubtitle ?? definition.subtitle)
      : definition.subtitle;
  return [activeTitle(state, card), subtitle ?? ""].join("#").replaceAll("’", "'").toLowerCase();
}

function checkUniqueCopy(state: MatchState, card: RuntimeCard) {
  const identity = uniqueIdentity(state, card);
  if (!identity) return;
  const copies = Object.values(state.cards).filter(
    (other) => other.controller === card.controller && uniqueIdentity(state, other) === identity,
  );
  if (copies.length < 2) return;
  // This is an immediate game rule. It precedes the queued play triggers
  // even when the controller chooses to defeat the newly played copy.
  state.pendingChoices.push({
    id: "choice-" + state.nextChoiceNumber++,
    sourceId: card.instanceId,
    playerId: card.controller,
    prompt: "Choose a unique copy to defeat",
    options: copies
      .filter((c) => c.zone !== "leader")
      .map((copy) => ({
        id: copy.instanceId,
        label: activeTitle(state, copy) + " (" + copy.instanceId + ", " + copy.damage + " damage)",
        effects: [{ type: "completeDefeat", id: copy.instanceId }],
      })),
  });
}

export function isAttached(state: MatchState, card: RuntimeCard) {
  return Object.values(state.cards).some((host) => host.upgrades.includes(card.instanceId));
}
// Token upgrades follow their host. A non-token attachment keeps its own
// controller even when it is on an enemy unit (CR 1.5).
export function changeController(state: MatchState, unit: RuntimeCard, playerId: PlayerId) {
  unit.controller = playerId;
  for (const id of unit.upgrades) {
    if (getDefinition(state, id).types.includes("token")) {
      state.cards[id].owner = playerId;
      state.cards[id].controller = playerId;
    }
  }
  checkUniqueCopy(state, unit);
}
export function isUnitInPlay(state: MatchState, card: RuntimeCard): boolean {
  if (card.zone !== "groundArena" && card.zone !== "spaceArena") return false;
  const definition = getDefinition(state, card.instanceId);
  return (
    (definition.cardType === "unit" ||
      definition.cardType === "leader" ||
      (definition.cardType === "token" && definition.types.includes("unit"))) &&
    !isAttached(state, card)
  );
}

export function baseFor(state: MatchState, owner: PlayerId): RuntimeCard | undefined {
  return Object.values(state.cards).find(
    (card) =>
      card.controller === owner &&
      card.zone === "base" &&
      getDefinition(state, card.instanceId).cardType === "base",
  );
}

// Ties use insertion order. Explicit positions keep top and bottom moves
// independent of instance identifiers, including numeric fixture aliases.
export function deckCards(state: MatchState, owner?: PlayerId) {
  return Object.values(state.cards)
    .filter((card) => card.zone === "deck" && !card.reserved && (!owner || card.owner === owner))
    .sort((a, b) => (a.deckPosition ?? 0) - (b.deckPosition ?? 0));
}
export function placeInDeck(
  state: MatchState,
  id: string,
  destination: "topOfDeck" | "bottomOfDeck",
) {
  const deck = deckCards(state, state.cards[id].owner);
  const position =
    destination === "topOfDeck"
      ? (deck[0]?.deckPosition ?? 0) - 1
      : (deck.at(-1)?.deckPosition ?? 0) + 1;
  moveCardToZone(state, id, "deck");
  state.cards[id].deckPosition = position;
}
function offerBaseProtection(state: MatchState, upgrade: RuntimeCard) {
  const base = Object.values(state.cards).find(
    (c) => c.zone === "base" && c.upgrades.includes(upgrade.instanceId),
  );
  if (!base) return false;
  const protectors = Object.values(state.cards).filter(
    (c) =>
      c.controller === base.controller &&
      isUnitInPlay(state, c) &&
      unitRuleActive(state, c, "protectBaseUpgrade"),
  );
  if (!protectors.length) return false;
  enqueue(state, {
    type: "choice",
    choice: {
      id: "choice-" + state.nextChoiceNumber++,
      playerId: base.controller,
      sourceId: upgrade.instanceId,
      prompt: "Defeat a unit instead of the base upgrade?",
      options: [
        ...protectors.map((unit) => ({
          id: unit.instanceId,
          label: getDefinition(state, unit.instanceId).title,
          effects: [{ type: "completeDefeat" as const, id: unit.instanceId }],
        })),
        {
          id: "decline",
          label: "Defeat the upgrade",
          effects: [{ type: "completeDefeat", id: upgrade.instanceId }],
        },
      ],
    },
  });
  return true;
}
export function moveCardToZone(
  state: MatchState,
  cardId: string,
  zone: RuntimeCard["zone"],
  protectionResolved = false,
): void {
  const card = state.cards[cardId];
  if (!card) throw new Error(`Missing runtime card: ${cardId}`);
  if (
    !protectionResolved &&
    zone === "discard" &&
    card.zone === "base" &&
    offerBaseProtection(state, card)
  )
    return;
  const previousZone = card.zone;
  const previousExhausted = card.exhausted;
  const definition = getDefinition(state, card.instanceId);
  const unit = isUnitInPlay(state, card);
  const leavesPlay =
    (previousZone === "groundArena" || previousZone === "spaceArena" || previousZone === "base") &&
    zone !== "groundArena" &&
    zone !== "spaceArena" &&
    zone !== "base";
  // CR 3.4.5–6. Deploying a leader is not a play. A defeated leader
  // returns exhausted with its epic counter, even on an attempted bounce.
  const leavingLeader = leavesPlay && definition.cardType === "leader";
  const wasDefeatedUnit = unit && (leavingLeader || zone === "discard");
  const previousAttachments = wasDefeatedUnit ? [...card.upgrades] : undefined;
  if (wasDefeatedUnit) {
    const player = state.players[card.controller];
    const traits = (player.defeatedTraitsThisPhase ??= []);
    for (const trait of effectiveTraits(state, card))
      if (!traits.includes(trait)) traits.push(trait);
  }
  const lastStats = wasDefeatedUnit
    ? {
        defeatedController: card.controller,
        support: state.combat?.attackerId === cardId ? state.combat.modifier?.support : undefined,
        defeatedPower: effectivePower(state, card),
        lostWhenDefeated: unitRuleActive(state, card, "loseWhenDefeated"),
        defeatedExperience: card.experience,
        hadWeakness: card.upgrades.some(
          (id) => getDefinition(state, id).canonicalId === "weakness",
        ),
      }
    : undefined;
  delete card.reserved;
  if (zone !== "discard") delete card.playFromDiscard;
  if (previousZone === "hand" && zone === "discard" && definition.cardType !== "event")
    enqueue(state, {
      type: "trigger",
      playerId: card.controller,
      event: { type: "discarded", sourceId: cardId },
    });
  if (zone !== "deck") delete card.deckPosition;
  if (zone !== "discard") delete card.defeatedThisPhase;
  const shouldCollectBounty =
    (wasDefeatedUnit || (unit && zone === "capture")) && hasPrintedBountyAbility(definition);
  if (leavingLeader) zone = "leader";
  if (wasDefeatedUnit && state.combat?.defenderId === cardId) state.combat.defenderDefeated = true;
  if (leavesPlay) {
    // CR 1.9.5, 3.6.11. Snapshot the departing unit first. Counters
    // and granted effects belong to its old in-play instance only.
    card.damage = card.experience = card.shield = card.temporaryHp = card.temporaryPower = 0;
    card.exhausted = false;
    card.playedThisPhase = false;
    card.traits = [...(definition.traits ?? [])];
    card.keywords = [...(definition.keywords ?? [])];
    delete card.putIntoPlayThisPhase;
    delete card.modesThisPhase;
    // CR 3.6.11, 3.7. A departing host loses all attachments. Tokens
    // are set aside and never become cards in a hand or discard pile.
    for (const host of Object.values(state.cards)) {
      if (host.upgrades.includes(cardId))
        host.upgrades = host.upgrades.filter((id) => id !== cardId);
      if (host.linkedModifiers)
        host.linkedModifiers = host.linkedModifiers.filter((m) => m.sourceId !== cardId);
    }
    const attachments = card.upgrades.splice(0);
    for (const id of attachments) moveCardToZone(state, id, "discard");
    delete card.linkedModifiers;
    delete card.returnToOwnerAtRegroup;
    delete card.attackPower;
    delete card.whileDefendingBonus;
    delete card.attacksThisPhase;
    delete card.attackedBaseThisPhase;
    delete card.preventCombat;
    delete card.noCombatDamage;
    delete card.lostKeywords;
    delete card.copiedWhenPlayed;
    delete card.attackKeywords;
    delete card.phaseKeywords;
    delete card.skipNextReady;
    delete card.usedThisPhase;
    delete card.usedThisRound;
    if (definition.types.includes("token")) zone = "outsideTheGame";
  }
  card.zone = zone;
  if (leavingLeader) {
    card.exhausted = true;
    card.playedThisPhase = false;
    delete card.deployedThisPhase;
    card.controller = card.owner;
  }
  if (previousZone === "leader" && deployed(card)) card.exhausted = false;
  if (wasDefeatedUnit) {
    if (zone === "discard") card.defeatedThisPhase = true;
    state.phaseHistory.unitsDefeatedByController[card.controller] += 1;
    if (definition.aspects?.includes("heroism"))
      state.players[card.controller].heroDefeatedThisPhase = true;
    enqueue(state, {
      type: "trigger",
      playerId: card.controller,
      event: {
        type: "defeated",
        ...lastStats,
        defeatedId: cardId,
        attachments: previousAttachments,
      },
    });
  }
  if (previousZone === "resource" && zone !== "resource") {
    delete card.resourcePosition;
    state.players[card.controller].resources = Math.max(
      0,
      state.players[card.controller].resources - 1,
    );
    if (!previousExhausted) {
      state.players[card.controller].readyResources = Math.max(
        0,
        state.players[card.controller].readyResources - 1,
      );
    }
  } else if (previousZone !== "resource" && zone === "resource") {
    state.players[card.controller].resources += 1;
  }
  if (zone === "discard" || zone === "deck" || zone === "hand" || zone === "resource") {
    card.exhausted = false;
    card.temporaryPower = 0;
    card.temporaryHp = 0;
  }
  if (shouldCollectBounty) collectBounty(state, card);
  if (leavesPlay) card.controller = card.owner;
  if (previousZone !== zone && (deployed(card) || zone === "base")) checkUniqueCopy(state, card);
}

// The stream is part of match state, so a replay from a saved state
// takes the same branches. Callers can supply a seed for deterministic tests.
export function randomIndex(state: MatchState, size: number) {
  if (!Number.isSafeInteger(size) || size <= 0) throw new RangeError("Expected a non-empty pool");
  let value = (state.randomState = ((state.randomState ?? 0) + 0x6d2b79f5) >>> 0);
  value = Math.imul(value ^ (value >>> 15), value | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
  return Math.floor((((value ^ (value >>> 14)) >>> 0) * size) / 0x100000000);
}

export function opponentOf(playerId: PlayerId): PlayerId {
  return playerId === "player-one" ? "player-two" : "player-one";
}

export function getDefinition(state: MatchState, instanceId: string): SwuCardDefinition {
  const card = state.cards[instanceId];
  if (!card) throw new Error(`Missing runtime card: ${instanceId}`);
  const definition = state.definitions[card.definitionId];
  if (!definition) throw new Error(`Missing card definition: ${card.definitionId}`);
  return definition;
}

function controlledUnitCount(state: MatchState, playerId: PlayerId) {
  return Object.values(state.cards).filter(
    (card) => card.controller === playerId && isUnitInPlay(state, card),
  ).length;
}

function hasActiveCoordinate(state: MatchState, card: RuntimeCard): boolean {
  return card.keywords.includes("coordinate") && controlledUnitCount(state, card.controller) >= 3;
}

function coordinateStatBonus(definition: SwuCardDefinition): {
  readonly power: number;
  readonly hp: number;
} {
  const match = definition.text?.match(/Coordinate\s+—\s+This unit gets\s+([+−-]\d+)\/([+−-]\d+)/i);
  if (!match) return { power: 0, hp: 0 };
  const parseModifier = (value: string) => Number.parseInt(value.replace("−", "-"), 10);
  return { power: parseModifier(match[1]), hp: parseModifier(match[2]) };
}

function coordinateGrantedKeywords(definition: SwuCardDefinition): SwuKeyword[] {
  const text = definition.text ?? "";
  const keywords: SwuKeyword[] = [];
  for (const keyword of [
    "ambush",
    "grit",
    "overwhelm",
    "raid",
    "restore",
    "saboteur",
    "sentinel",
  ] as const) {
    if (new RegExp(`Coordinate\\s+—\\s+${keyword}\\b`, "i").test(text)) keywords.push(keyword);
  }
  return keywords;
}

function grantedKeywordsFromText(text: string | null | undefined, prefix: string): SwuKeyword[] {
  const keywords: SwuKeyword[] = [];
  for (const keyword of [
    "ambush",
    "grit",
    "overwhelm",
    "raid",
    "restore",
    "saboteur",
    "sentinel",
    "shielded",
  ] as const) {
    if (new RegExp(`${prefix}\\s+${keyword}\\b`, "i").test(text ?? "")) keywords.push(keyword);
  }
  return keywords;
}

function compareConditionValue(value: number, comparison: SwuComparison): boolean {
  switch (comparison.operator) {
    case "eq":
      return value === comparison.value;
    case "gt":
      return value > comparison.value;
    case "gte":
      return value >= comparison.value;
    case "lt":
      return value < comparison.value;
    case "lte":
      return value <= comparison.value;
  }
}

export function constantConditionMet(
  state: MatchState,
  card: RuntimeCard,
  condition: SwuCondition,
): boolean {
  switch (condition.type) {
    case "friendlyTraitDefeated":
      return !!state.players[card.controller].defeatedTraitsThisPhase?.includes(condition.trait);
    case "playedVillainy":
      return !!state.players[card.controller].playedVillainyThisPhase;
    case "heroDefeated":
      return !!state.players[card.controller].heroDefeatedThisPhase;
    case "twoOpposingPlays":
      return (state.players[opponentOf(card.controller)].cardsPlayedThisPhase ?? 0) >= 2;
    case "anotherEntered":
      return (state.players[card.controller].unitsEnteredThisPhase ?? 0) > 1;
    case "sourceInArena":
      return isUnitInPlay(state, card);
    case "gaveToken":
      return !!state.players[card.controller].gaveTokenThisPhase;
    case "defenderDefeated":
    case "damagedDefender":
    case "playedOnSelf":
    case "enemyWithWeaknessDefeated":
    case "defendingCostsMore":
    case "defeatedPowerAtLeast":
      return false;
    case "fewerResources":
      return (
        state.players[card.controller].resources <
        state.players[opponentOf(card.controller)].resources
      );
    case "moreBaseDamage":
      return (
        (baseFor(state, card.controller)?.damage ?? 0) >
        (baseFor(state, opponentOf(card.controller))?.damage ?? 0)
      );
    case "always":
      return true;
    case "attackDefender": {
      const defender = state.combat && state.cards[state.combat.defenderId];
      return (
        !!defender &&
        (condition.damaged === undefined ||
          (defender.damage > 0 && defender.zone !== "base") === condition.damaged) &&
        (condition.exhausted === undefined || condition.exhausted === defender.exhausted) &&
        (condition.playedThisPhase === undefined ||
          condition.playedThisPhase === defender.playedThisPhase)
      );
    }
    case "anyOf":
      return condition.conditions.some((c) => constantConditionMet(state, card, c));
    case "firstRound":
      return (state.round ?? 1) === 1;
    case "sourceStatus":
      return (
        (condition.damaged === undefined || condition.damaged === card.damage > 0) &&
        (condition.remainingHpAtLeast === undefined ||
          effectiveHp(state, card) - card.damage >= condition.remainingHpAtLeast) &&
        (condition.exhausted === undefined || condition.exhausted === card.exhausted)
      );
    case "allResourcesExhausted":
      return state.players[card.controller].readyResources === 0;
    case "aspectIcons": {
      const count = Object.values(state.cards).reduce((n, candidate) => {
        if (candidate.controller !== card.controller || !isConstantSourceActive(candidate))
          return n;
        const def = getDefinition(state, candidate.instanceId);
        if (!deployed(candidate) && def.cardType !== "upgrade" && !isAttached(state, candidate))
          return n;
        return (
          n + activeAspects(state, candidate).filter((icon) => icon === condition.aspect).length
        );
      }, 0);
      return compareConditionValue(count, condition.comparison);
    }
    case "hasInitiative": {
      const playerId =
        condition.controller === "opponent" ? opponentOf(card.controller) : card.controller;
      return state.players[playerId].hasInitiative;
    }
    case "resources": {
      const playerId =
        condition.controller === "opponent" ? opponentOf(card.controller) : card.controller;
      return compareConditionValue(state.players[playerId].resources, condition.comparison);
    }
    case "baseDamage": {
      if (condition.controller === "any")
        return Object.values(state.players).some((p) =>
          compareConditionValue(baseFor(state, p.id)?.damage ?? 0, condition.comparison),
        );
      const playerId =
        condition.controller === "opponent" ? opponentOf(card.controller) : card.controller;
      const base = baseFor(state, playerId);
      return compareConditionValue(base?.damage ?? 0, condition.comparison);
    }
    case "controlsAspect": {
      const playerId =
        condition.controller === "opponent" ? opponentOf(card.controller) : card.controller;
      return Object.values(state.cards).some((candidate) => {
        return (
          candidate.controller === playerId &&
          (!condition.excludeSelf || candidate.instanceId !== card.instanceId) &&
          (candidate.zone === "groundArena" || candidate.zone === "spaceArena") &&
          activeAspects(state, candidate).includes(condition.aspect)
        );
      });
    }
    case "controlsTrait": {
      const playerId =
        condition.controller === "opponent" ? opponentOf(card.controller) : card.controller;
      return compareConditionValue(
        Object.values(state.cards).filter(
          (candidate) =>
            candidate.controller === playerId &&
            (!condition.excludeSelf || candidate.instanceId !== card.instanceId) &&
            (candidate.zone === "groundArena" || candidate.zone === "spaceArena") &&
            hasTrait(state, candidate, condition.trait),
        ).length,
        condition.comparison ?? { operator: "gte", value: 1 },
      );
    }
    case "controlsMoreUnits": {
      const playerId =
        condition.controller === "opponent" ? opponentOf(card.controller) : card.controller;
      const otherPlayerId = opponentOf(playerId);
      const countUnits = (controller: PlayerId) =>
        Object.values(state.cards).filter(
          (candidate) =>
            candidate.controller === controller &&
            isUnitInPlay(state, candidate) &&
            (!condition.arena || candidate.zone === condition.arena + "Arena"),
        ).length;
      return countUnits(playerId) > countUnits(otherPlayerId);
    }
    case "sourceIsUpgraded":
      return card.shield + card.experience + card.upgrades.length > 0;
    case "sourceIsDamaged":
      return card.damage > 0;
    case "unitsDefeatedThisPhase": {
      const playerId =
        condition.controller === "opponent" ? opponentOf(card.controller) : card.controller;
      const count =
        condition.controller === "any"
          ? state.phaseHistory.unitsDefeatedByController["player-one"] +
            state.phaseHistory.unitsDefeatedByController["player-two"]
          : state.phaseHistory.unitsDefeatedByController[playerId];
      return compareConditionValue(count, condition.comparison);
    }
    case "cardsInHand":
      return compareConditionValue(
        Object.values(state.cards).filter(
          (c) =>
            c.zone === "hand" &&
            constantControllerMatches(c, condition.controller, card.controller),
        ).length,
        condition.comparison,
      );
    case "hasKeyword":
      return Object.values(state.cards).some(
        (c) =>
          constantTargetMatchesCard(state, condition.target, card, c) &&
          c.keywords.includes(condition.keyword),
      );
    case "baseUpgraded":
      return (baseFor(state, card.controller)?.upgrades.length ?? 0) > 0;
    case "readyResources":
      return (
        state.players[
          condition.controller === "opponent" ? opponentOf(card.controller) : card.controller
        ].readyResources >= condition.amount
      );
    case "firstAttack":
      return state.combat?.attackerId === card.instanceId && card.attacksThisPhase === 1;
    case "sourceIsAttacking":
      return state.combat?.attackerId === card.instanceId;
    case "sourceIsDefending":
      return state.combat?.defenderId === card.instanceId;
    case "hasTarget": {
      const n = Object.values(state.cards).filter((candidate) =>
        constantTargetMatchesCard(state, condition.target, card, candidate),
      ).length;
      return condition.comparison ? compareConditionValue(n, condition.comparison) : n > 0;
    }
  }
}

function isSelfEffect(effect: SwuEffect): boolean {
  return "target" in effect && effect.target?.type === "self";
}

function isConstantSourceActive(card: RuntimeCard): boolean {
  return (
    card.zone === "base" ||
    card.zone === "leader" ||
    card.zone === "groundArena" ||
    card.zone === "spaceArena"
  );
}

function constantControllerMatches(
  candidate: RuntimeCard,
  controller: SwuController | undefined,
  sourcePlayerId: PlayerId,
): boolean {
  if (!controller || controller === "any") return true;
  if (controller === "friendly") return candidate.controller === sourcePlayerId;
  return candidate.controller === opponentOf(sourcePlayerId);
}

function constantTargetMatchesCard(
  state: MatchState,
  target: SwuTarget,
  source: RuntimeCard,
  candidate: RuntimeCard,
  granting = false,
): boolean {
  if (target.type === "self") return source.instanceId === candidate.instanceId;
  if (target.type === "attachedUnit")
    return (
      candidate.upgrades.includes(source.instanceId) &&
      (target.exhausted === undefined || target.exhausted === candidate.exhausted)
    );
  if (target.type === "base") {
    const definition = getDefinition(state, candidate.instanceId);
    return (
      definition.cardType === "base" &&
      constantControllerMatches(candidate, target.controller, source.controller)
    );
  }
  if (target.type !== "card") return false;
  if (target.isHost && !candidate.upgrades.includes(source.instanceId)) return false;
  if (target.instanceId && candidate.instanceId !== target.instanceId) return false;
  if (
    target.cardTypes?.includes("unit") &&
    !target.cardTypes.includes("upgrade") &&
    deployed(candidate) &&
    !isUnitInPlay(state, candidate)
  )
    return false;
  if (!matchesAbilityFilters(state, candidate, target, granting)) return false;
  if (!constantControllerMatches(candidate, target.controller, source.controller)) return false;
  if (target.excludeSelf && candidate.instanceId === source.instanceId) return false;
  if (target.zones && !target.zones.includes(candidate.zone)) return false;
  if (candidate.exhausted !== (target.exhausted ?? candidate.exhausted)) return false;
  if (
    target.damaged !== undefined &&
    (target.damaged ? candidate.damage === 0 : candidate.damage > 0)
  ) {
    return false;
  }
  const definition = getDefinition(state, candidate.instanceId);
  return (
    (!target.title || activeTitle(state, candidate) === target.title) &&
    (!target.ids || target.ids.includes(definition.id)) &&
    (!target.cardTypes || target.cardTypes.includes(definition.cardType)) &&
    (!target.aspects ||
      target.aspects.some((aspect) => activeAspects(state, candidate).includes(aspect))) &&
    (!target.arena ||
      (deployed(candidate)
        ? candidate.zone === target.arena + "Arena"
        : definition.arena === target.arena)) &&
    (!target.traits || target.traits.some((trait) => hasTrait(state, candidate, trait))) &&
    (!target.withoutTraits ||
      target.withoutTraits.every((trait) => !hasTrait(state, candidate, trait))) &&
    (target.unique === undefined || definition.unique === target.unique) &&
    (!target.cost || compareConditionValue(definition.cost ?? 0, target.cost)) &&
    (!target.power ||
      compareConditionValue(
        (definition.power ?? 0) + candidate.experience + candidate.temporaryPower,
        target.power,
      )) &&
    (!target.hp ||
      compareConditionValue(
        (definition.hp ?? 0) + candidate.experience + candidate.temporaryHp,
        target.hp,
      ))
  );
}

function constantEffectAppliesToCard(
  state: MatchState,
  effect: SwuEffect,
  source: RuntimeCard,
  candidate: RuntimeCard,
): boolean {
  return (
    (effect.type === "modifyStats" ||
      effect.type === "modifyStatsPer" ||
      effect.type === "gainKeyword" ||
      effect.type === "loseKeyword" ||
      effect.type === "gainTrait" ||
      effect.type === "restrictAttack" ||
      effect.type === "combatDamageFirst" ||
      effect.type === "unitRule" ||
      effect.type === "preventDamage" ||
      effect.type === "loseHealing") &&
    constantTargetMatchesCard(
      state,
      effect.target,
      source,
      candidate,
      effect.type === "gainKeyword" || effect.type === "loseKeyword",
    )
  );
}

function statMultiplierForEffect(
  state: MatchState,
  card: RuntimeCard,
  source: RuntimeCard,
  effect: Extract<SwuEffect, { type: "modifyStatsPer" }>,
): number {
  if (effect.per === "damageOnTarget") return card.damage;
  if (effect.per === "friendlyResources")
    return Math.floor(state.players[card.controller].resources / (effect.divisor ?? 1));
  if (effect.per === "baseUpgrades") return baseFor(state, source.controller)?.upgrades.length ?? 0;
  if (effect.per === "raid") return keywordValue(state, card, "raid");
  if (effect.per === "targetCount") {
    return Object.values(state.cards).filter((candidate) =>
      constantTargetMatchesCard(state, effect.count, source, candidate),
    ).length;
  }
  return 0;
}

// This trait copy applies in all zones. Use the leader's current face without
// recursively resolving every ability that looks at another unit's traits.
function intrinsicTraits(state: MatchState, card: RuntimeCard): readonly string[] {
  const definition = getDefinition(state, card.instanceId);
  const printed =
    deployed(card) || card.flipped ? (definition.backSideTraits ?? card.traits) : card.traits;
  if (
    !definition.abilities?.some(
      (a) =>
        a.kind === "constant" &&
        a.effects?.some((e) => e.type === "unitRule" && e.rule === "leaderTraits"),
    )
  )
    return printed;
  const traits = Object.values(state.cards).flatMap((candidate) => {
    if (
      candidate === card ||
      candidate.controller !== card.controller ||
      !isConstantSourceActive(candidate)
    )
      return [];
    const definition = getDefinition(state, candidate.instanceId);
    if (definition.cardType !== "leader") return [];
    return (
      deployed(candidate) || candidate.flipped
        ? (definition.backSideTraits ?? candidate.traits)
        : candidate.traits
    ).filter((t) => t.toLowerCase() !== "force");
  });
  return [...printed, ...traits];
}
function hasTrait(state: MatchState, card: RuntimeCard, trait: string): boolean {
  if (state.players[card.controller].lostTraits?.includes(trait.toLowerCase())) return false;
  return intrinsicTraits(state, card).some(
    (candidate) => candidate.toLowerCase() === trait.toLowerCase(),
  );
}

export function matchesAbilityFilters(
  state: MatchState,
  card: RuntimeCard,
  target: Extract<SwuTarget, { type: "card" }>,
  granting = false,
) {
  if (
    target.printedKeyword &&
    !getDefinition(state, card.instanceId).keywords?.includes(target.printedKeyword)
  )
    return false;
  if (target.unattached && isAttached(state, card)) return false;
  if (target.hasShield !== undefined && target.hasShield !== card.shield > 0) return false;
  if (
    target.upgraded !== undefined &&
    target.upgraded !== card.shield + card.experience + card.upgrades.length > 0
  )
    return false;
  if (target.combat === "attacking" && state.combat?.attackerId !== card.instanceId) return false;
  if (target.combat === "defending" && state.combat?.defenderId !== card.instanceId) return false;
  if (target.noAbilities) {
    const def = getDefinition(state, card.instanceId);
    const text =
      def.cardType === "leader" && (deployed(card) || card.flipped) ? def.deployBox : def.text;
    if (
      text?.trim() ||
      def.abilities?.some((a) => visibleAbility(card, a)) ||
      card.keywords.length > 0
    )
      return false;
    if (!granting && effectiveKeywords(state, card).length > 0) return false;
  }
  if (target.keywords) {
    const keywords = granting ? card.keywords : effectiveKeywords(state, card);
    if (!target.keywords.some((k) => keywords.includes(k))) return false;
  }
  return true;
}

interface ActiveConstantEffect {
  readonly effect: SwuEffect;
  readonly source: RuntimeCard;
}

function activeConstantEffects(
  state: MatchState,
  card: RuntimeCard,
  grantsOnly = false,
): ActiveConstantEffect[] {
  return Object.values(state.cards).flatMap((source) => {
    if (!isConstantSourceActive(source)) return [];
    const definition = getDefinition(state, source.instanceId);
    const support =
      state.combat?.attackerId === source.instanceId ? state.combat.modifier?.support : undefined;
    return [...(definition.abilities ?? []), ...(support?.abilities ?? [])].flatMap(
      (ability: SwuAbility) => {
        if (ability.kind !== "constant" || !visibleAbility(source, ability)) return [];
        if (
          grantsOnly &&
          !ability.effects?.some((e) => e.type === "gainKeyword" || e.type === "loseKeyword")
        )
          return [];
        if (
          ability.conditions &&
          !ability.conditions.every((condition) => constantConditionMet(state, source, condition))
        ) {
          return [];
        }
        return (ability.effects ?? [])
          .filter(
            (effect) =>
              (!grantsOnly || effect.type === "gainKeyword" || effect.type === "loseKeyword") &&
              (source.instanceId === card.instanceId || !isSelfEffect(effect)) &&
              constantEffectAppliesToCard(state, effect, source, card),
          )
          .map((effect) => ({ effect, source }));
      },
    );
  });
}

function attachedUpgradeStatBonus(
  state: MatchState,
  card: RuntimeCard,
): { readonly power: number; readonly hp: number } {
  return card.upgrades.reduce(
    (total, upgradeId) => {
      const upgrade = state.cards[upgradeId];
      const definition = upgrade ? state.definitions[upgrade.definitionId] : undefined;
      return {
        power: total.power + (definition?.upgradePower ?? 0),
        hp: total.hp + (definition?.upgradeHp ?? 0),
      };
    },
    { power: 0, hp: 0 },
  );
}

// CR 7.5.14. A gained Smuggle cost is independent of the printed one.
export function grantedSmuggleCost(state: MatchState, card: RuntimeCard) {
  if (card.zone !== "resource") return;
  for (const { effect } of activeConstantEffects(state, card, true)) {
    if (
      effect.type === "gainKeyword" &&
      effect.keyword === "smuggle" &&
      effect.smuggleSurcharge !== undefined
    ) {
      const def = getDefinition(state, card.instanceId);
      return {
        printed: (def.cost ?? 0) + effect.smuggleSurcharge,
        aspects: def.aspects ?? [],
        damage: 0,
      };
    }
  }
  return undefined;
}

type KeywordGrant = Extract<SwuEffect, { type: "gainKeyword" }>;
function grantValue(state: MatchState, source: RuntimeCard, effect: KeywordGrant) {
  const amount = effect.amount ?? 1;
  switch (effect.per) {
    case "exhaustedResources": {
      const player = state.players[source.controller];
      return amount * Math.max(0, player.resources - player.readyResources);
    }
    case "baseUpgrades":
      return amount * (baseFor(state, source.controller)?.upgrades.length ?? 0);
    case "targetCount": {
      const count = effect.count;
      return count
        ? amount *
            Object.values(state.cards).filter((c) =>
              constantTargetMatchesCard(state, count, source, c, true),
            ).length
        : 0;
    }
    default:
      return amount;
  }
}

function keywordGrants(state: MatchState, card: RuntimeCard) {
  const amounts = new Map<SwuKeyword, number>();
  const add = (keyword: SwuKeyword, amount: number) => {
    if (amount > 0) amounts.set(keyword, (amounts.get(keyword) ?? 0) + amount);
  };
  const def = getDefinition(state, card.instanceId);
  const printed =
    def.cardType === "leader" && (deployed(card) || card.flipped) ? def.deployBox : def.text;
  const value = (text: string | undefined | null, keyword: SwuKeyword) =>
    Number(text?.match(new RegExp(`\\b${keyword}\\s+(\\d+)\\b`, "i"))?.[1] ?? 1);
  for (const keyword of card.keywords) {
    if (
      def.cardType === "leader" &&
      card.zone === "leader" &&
      !new RegExp(`(?:^|\\n|, )${keyword}\\b`, "i").test(printed ?? "")
    )
      continue;
    add(keyword, value(printed, keyword));
  }
  if (hasActiveCoordinate(state, card)) {
    for (const keyword of coordinateGrantedKeywords(def))
      add(keyword, value(def.text?.split(/Coordinate\s+—/i)[1], keyword));
  }
  for (const entry of card.attackKeywords ?? []) add(entry.keyword, entry.amount);
  for (const entry of card.phaseKeywords ?? []) add(entry.keyword, entry.amount);
  const grants = activeConstantEffects(state, card, true);
  for (const { effect, source } of grants)
    if (effect.type === "gainKeyword") add(effect.keyword, grantValue(state, source, effect));
  // Legacy hand-authored upgrades sometimes have no typed grant. Prefer the
  // structured value where present, or the same upgrade would count twice.
  for (const id of card.upgrades) {
    const d = getDefinition(state, id);
    for (const text of [d.text, d.pilotText]) {
      for (const keyword of grantedKeywordsFromText(text, "Attached unit gains")) {
        if (
          !grants.some(
            (g) =>
              g.source.instanceId === id &&
              g.effect.type === "gainKeyword" &&
              g.effect.keyword === keyword,
          )
        )
          add(keyword, value(text, keyword));
      }
    }
  }
  if (state.combat?.attackerId === card.instanceId) {
    const modifier = state.combat.modifier;
    if (modifier?.keyword) add(modifier.keyword, modifier.amount ?? 1);
    for (const entry of modifier?.support?.keywords ?? []) add(entry.keyword, entry.amount);
    if (modifier?.replace) {
      const amount = amounts.get(modifier.replace) ?? 0;
      amounts.delete(modifier.replace);
      add(modifier.replace === "raid" ? "restore" : "raid", amount);
    }
  }
  for (const { effect } of grants)
    if (effect.type === "loseKeyword") amounts.delete(effect.keyword);
  for (const keyword of card.lostKeywords ?? []) amounts.delete(keyword);
  return amounts;
}
export function keywordValue(state: MatchState, card: RuntimeCard, keyword: "restore" | "raid") {
  return keywordGrants(state, card).get(keyword) ?? 0;
}
export function effectiveKeywords(state: MatchState, card: RuntimeCard): SwuKeyword[] {
  return [...keywordGrants(state, card).keys()];
}

export function unitRuleActive(
  state: MatchState,
  card: RuntimeCard,
  rule: Extract<SwuEffect, { type: "unitRule" }>["rule"],
) {
  return activeConstantEffects(state, card).some(
    ({ effect }) => effect.type === "unitRule" && effect.rule === rule,
  );
}

export function effectiveTraits(state: MatchState, card: RuntimeCard): string[] {
  const constantTraits = activeConstantEffects(state, card)
    .filter(
      (
        active,
      ): active is ActiveConstantEffect & {
        readonly effect: Extract<SwuEffect, { type: "gainTrait" }>;
      } => active.effect.type === "gainTrait",
    )
    .map((active) => active.effect.trait);
  const traits = [...intrinsicTraits(state, card), ...constantTraits];
  return traits.filter(
    (trait, index) =>
      !state.players[card.controller].lostTraits?.includes(trait.toLowerCase()) &&
      traits.findIndex((candidate) => candidate.toLowerCase() === trait.toLowerCase()) === index,
  );
}

export function effectiveAttackRestrictions(
  state: MatchState,
  card: RuntimeCard,
): Extract<SwuEffect, { type: "restrictAttack" }>["restriction"][] {
  return activeConstantEffects(state, card)
    .filter(
      (
        active,
      ): active is ActiveConstantEffect & {
        readonly effect: Extract<SwuEffect, { type: "restrictAttack" }>;
      } => active.effect.type === "restrictAttack",
    )
    .map((active) => active.effect.restriction);
}

export function dealsCombatDamageFirst(state: MatchState, card: RuntimeCard): boolean {
  return activeConstantEffects(state, card).some(
    (
      active,
    ): active is ActiveConstantEffect & {
      readonly effect: Extract<SwuEffect, { type: "combatDamageFirst" }>;
    } => active.effect.type === "combatDamageFirst",
  );
}

export function canBeHealed(state: MatchState, card: RuntimeCard): boolean {
  return !activeConstantEffects(state, card).some(
    (
      active,
    ): active is ActiveConstantEffect & {
      readonly effect: Extract<SwuEffect, { type: "loseHealing" }>;
    } => active.effect.type === "loseHealing",
  );
}

export function consumeDamagePrevention(
  state: MatchState,
  card: RuntimeCard,
  amount: number,
): boolean {
  const active = Object.values(state.cards).flatMap((source) => {
    if (!isConstantSourceActive(source)) return [];
    const definition = getDefinition(state, source.instanceId);
    return (definition.abilities ?? []).flatMap((ability: SwuAbility) => {
      if (ability.kind !== "replacement") return [];
      if (
        ability.conditions &&
        !ability.conditions.every((condition) => constantConditionMet(state, source, condition))
      ) {
        return [];
      }
      return (ability.effects ?? [])
        .filter(
          (effect): effect is Extract<SwuEffect, { type: "preventDamage" }> =>
            effect.type === "preventDamage" &&
            amount >= (effect.minimum ?? 1) &&
            constantTargetMatchesCard(state, effect.target, source, card),
        )
        .map((effect) => ({ effect, source }));
    });
  })[0];
  if (!active) return false;
  moveCardToZone(state, active.source.instanceId, "discard");
  if (active.effect.then?.length)
    enqueue(state, {
      type: "effects",
      sourceId: active.source.instanceId,
      playerId: active.source.controller,
      effects: active.effect.then,
    });
  return true;
}

function hasPrintedBountyAbility(definition: SwuCardDefinition): boolean {
  return /(?:^|\n|["“])\s*Bounty\s+[—-]/i.test(definition.text ?? "");
}

function drawForBountyCollector(state: MatchState, playerId: PlayerId, amount: number): void {
  for (const card of deckCards(state, playerId).slice(0, amount)) {
    moveCardToZone(state, card.instanceId, "hand");
  }
}

function resourceForBountyCollector(state: MatchState, playerId: PlayerId): void {
  const card = deckCards(state, playerId)[0];
  if (!card) return;
  moveCardToZone(state, card.instanceId, "resource");
  card.exhausted = true;
}

function collectBounty(state: MatchState, defeatedCard: RuntimeCard): void {
  const collector = opponentOf(defeatedCard.controller);
  const definition = getDefinition(state, defeatedCard.instanceId);
  const text = definition.text ?? "";
  if (/Bounty\s+[—-]\s+Draw 2 cards/i.test(text)) drawForBountyCollector(state, collector, 2);
  else if (/Bounty\s+[—-]\s+Draw a card/i.test(text)) drawForBountyCollector(state, collector, 1);
  else if (/Bounty\s+[—-]\s+Put the top card of your deck into play as a resource/i.test(text)) {
    resourceForBountyCollector(state, collector);
  }
  logMove(state, {
    playerId: collector,
    type: "framework.bounty.collect",
    message: `${definition.title} bounty was collected.`,
    public: true,
  });
}

export function effectivePower(state: MatchState, card: RuntimeCard): number {
  const definition = getDefinition(state, card.instanceId);
  const upgradeBonus = attachedUpgradeStatBonus(state, card);
  const coordinateBonus = hasActiveCoordinate(state, card)
    ? coordinateStatBonus(definition).power
    : 0;
  const constantPower = activeConstantEffects(state, card).reduce(
    (total, { effect, source }) =>
      total +
      (effect.type === "modifyStats"
        ? (effect.power ?? 0)
        : effect.type === "modifyStatsPer"
          ? (effect.power ?? 0) * statMultiplierForEffect(state, card, source, effect)
          : 0),
    0,
  );
  const keywords = keywordGrants(state, card);
  const gritPower = keywords.has("grit") ? card.damage : 0;
  const raidPower = state.combat?.attackerId === card.instanceId ? (keywords.get("raid") ?? 0) : 0;
  const modifier = state.combat?.attackerId === card.instanceId ? state.combat.modifier : undefined;
  const sharedPower =
    modifier?.powerWithSharedTrait &&
    Object.values(state.cards).some(
      (other) =>
        other !== card &&
        other.controller === card.controller &&
        isUnitInPlay(state, other) &&
        effectiveTraits(state, other).some((trait) => effectiveTraits(state, card).includes(trait)),
    )
      ? modifier.powerWithSharedTrait
      : 0;
  const markedBonus =
    state.combat?.attackerId === card.instanceId
      ? (state.cards[state.combat.defenderId].whileDefendingBonus ?? 0)
      : 0;
  return Math.max(
    0,
    (definition.power ?? 0) +
      (card.attackPower ?? 0) +
      (modifier?.power ?? 0) +
      sharedPower +
      markedBonus +
      card.experience +
      card.temporaryPower +
      (card.linkedModifiers?.reduce((sum, m) => sum + m.power, 0) ?? 0) +
      upgradeBonus.power +
      coordinateBonus +
      constantPower +
      gritPower +
      raidPower,
  );
}

export function effectiveHp(state: MatchState, card: RuntimeCard): number {
  const definition = getDefinition(state, card.instanceId);
  const upgradeBonus = attachedUpgradeStatBonus(state, card);
  const coordinateBonus = hasActiveCoordinate(state, card) ? coordinateStatBonus(definition).hp : 0;
  const constantHp = activeConstantEffects(state, card).reduce(
    (total, { effect, source }) =>
      total +
      (effect.type === "modifyStats"
        ? (effect.hp ?? 0)
        : effect.type === "modifyStatsPer"
          ? (effect.hp ?? 0) * statMultiplierForEffect(state, card, source, effect)
          : 0),
    0,
  );
  return Math.max(
    0,
    (definition.hp ?? 0) +
      card.experience +
      card.temporaryHp +
      (card.linkedModifiers?.reduce((sum, m) => sum + m.hp, 0) ?? 0) +
      upgradeBonus.hp +
      coordinateBonus +
      constantHp,
  );
}

export function logMove(
  state: MatchState,
  entry: Omit<MatchState["moveLog"][number], "sequence">,
): void {
  state.moveLog.push({ ...entry, sequence: state.nextLogNumber++ });
}
