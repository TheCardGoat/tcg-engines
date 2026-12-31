import { matchesControllerRelation } from "./controller-relation.ts";
import { battlefieldScoreAward } from "./battlefield-scoring.ts";
import { requireLegal } from "./legality.ts";
import { payResources } from "./resource-payment.ts";
import { immediateEffects, movementEffects, destinationCount } from "./effect-walk.ts";
import {
  activationCostOptions,
  triggeredAbilities,
  triggerMatchesEvent,
  triggerPerformed,
} from "./abilities.ts";
import { replacementDecision, replacementPayment } from "./execution.ts";
import { spellChoiceOptions } from "./choices.ts";
import { currentTargets, targetGroupsLegal } from "./target-groups.ts";
import { getGameplayCard, gameplayCards } from "@tcg/riftbound-cards/gameplay";
import { nameInStandardSets } from "./standard-sets.ts";
import { keywords, hasAnyCardKind, riftboundConstructedBan } from "@tcg/riftbound-types";
import type {
  Keyword,
  Ability,
  Amount,
  Cost,
  Domain,
  Power,
  MovementRestriction,
  Recipient,
  TriggerEvent,
  Trigger,
} from "@tcg/riftbound-types";
import type {
  Battlefield,
  HarmChange,
  HarmReplacementOption,
  CardInstance,
  ChainItem,
  GameEvent,
  GameState,
  Location,
  PlayerId,
  Resolution,
  Source,
  TargetRef,
  Zone,
  KillAttribution,
  DamageAttributions,
  DamagePreventionOption,
  DeckInspection,
  InspectionState,
  PendingPlay,
  PlayContinuation,
  MovementContext,
  MovementPayment,
  DeathReplacementOption,
  TriggeredAbilityOption,
  EnergyPayment,
} from "./types.ts";
import {
  empowermentCount,
  maximumEmpowerments,
  hasCardKind,
  hiddenCapacity,
  base,
  inShowdown,
  attachments,
  tags,
  board,
  candidates,
  canBeTargeted,
  canSpendBuffs,
  damageImmune,
  lethalDamage,
  chainTargetMatches,
  targetCandidates,
  activatedEnergyDiscount,
  effectDamageBonus,
  targetMaximum,
  targetMinimum,
  conditionMet,
  definition,
  concealsChampionSleeve,
  rulesTextInstances,
  passiveCount,
  keyword,
  matches,
  targetMatches,
  might,
  effectiveMight,
  passiveMightReductions,
  spellNameForbidden,
  canBeKilled,
  nativeDeathReplacementApplies,
  moveDestinations,
  movementCost,
  sourceLocation,
  playLocations,
  nonHandAccelerate,
  nextUnitAccelerate,
  unitPlayAllowed,
  other,
  units,
  warded,
  victoryScore,
  withQueryIndex,
} from "./queries.ts";
import { shuffle } from "./random.ts";
import { createInstance } from "./setup.ts";
export { IllegalAction, requireLegal } from "./legality.ts";
export function event(state: GameState, entry: Omit<GameEvent, "sequence">): void {
  state.events.push({ sequence: state.events.length + 1, ...entry });
}
// Observe each action from its checkpoint, including journal replays. No derived Might cache is
// serialized: a new action starts from the actual board, and zone changes create new objects.
const mightyObservations = new WeakMap<GameState, Map<string, number>>();
const reductionObservations = new WeakMap<GameState, Map<string, number>>();
export function expireCreatedCard(
  state: GameState,
  card: CardInstance,
  duration: NonNullable<CardInstance["creationDuration"]>,
): void {
  if (card.creationDuration !== duration) return;
  delete card.creationDuration;
  if (card.zone === "removed") return;
  const publicObject = ["board", "legend", "trash", "banished", "champion"].includes(card.zone);
  relocate(state, card, "removed");
  event(state, {
    type: "ceased",
    player: card.owner,
    ...(publicObject && { card: card.id, cardId: card.cardId }),
  });
}
function expireCreatedLegends(state: GameState): void {
  for (const card of Object.values(state.cards)) {
    const source = card.createdBy && state.cards[card.createdBy.id];
    if (
      !card.createdBy ||
      card.zone === "removed" ||
      (source?.zone === "board" && source.version === card.createdBy.version)
    )
      continue;
    card.zone = "removed";
    card.version++;
    event(state, { type: "ceased", card: card.id, cardId: card.cardId });
  }
}
/** Replace preserves the logical battlefield and every status/reference (439.1.a). */
function replaceBattlefield(
  state: GameState,
  field: Battlefield,
  cardId: string,
  player: PlayerId,
): void {
  const token = getGameplayCard(cardId);
  requireLegal(
    hasCardKind(token, "battlefield") && token.token && token.behavior,
    "Replace with an implemented battlefield token",
  );
  const oldId = field.objectId ?? field.id;
  if (getGameplayCard(field.cardId).token)
    event(state, {
      type: "battlefieldTokenCeased",
      card: oldId,
      cardId: field.cardId,
      location: field.id,
    });
  else {
    (field.replacedCards ??= []).push({ id: oldId, cardId: field.cardId, owner: field.owner });
  }
  event(state, {
    type: "battlefieldReplaced",
    card: oldId,
    cardId: field.cardId,
    location: field.id,
    player,
  });
  field.cardId = cardId;
  field.owner = player;
  field.objectId = `battlefield-token:${state.nextId++}`;
  event(state, {
    type: "battlefieldCreated",
    card: field.objectId,
    cardId,
    location: field.id,
    player,
  });
}
function restoreBattlefield(
  state: GameState,
  field: Battlefield,
  objectId: string,
  player: PlayerId,
): void {
  const replaced = field.replacedCards ?? [];
  const original = replaced.find((card) => card.id === objectId);
  if (!getGameplayCard(field.cardId).token || !original) return;
  event(state, {
    type: "battlefieldTokenCeased",
    card: field.objectId ?? field.id,
    cardId: field.cardId,
    location: field.id,
  });
  field.replacedCards = replaced.filter((card) => card.id !== original.id);
  field.objectId = original.id;
  field.cardId = original.cardId;
  field.owner = original.owner;
  event(state, {
    type: "battlefieldRestored",
    card: original.id,
    cardId: original.cardId,
    location: field.id,
    player,
  });
}
export function refreshBoard(
  state: GameState,
  modification?: { source: string; cards: ReadonlySet<string> },
): void {
  expireControlEffects(state);
  expireCreatedLegends(state);
  const previous = mightyObservations.get(state);
  const priorReductions = reductionObservations.get(state);
  // Both snapshots are read-only. End the scan scope before emitting events or
  // running effects, which can change zones, controllers and attachments.
  const [current, reductions] = withQueryIndex(state, () => {
    const army = units(state);
    return [
      new Map<string, number>(
        army.map((card) => [`${card.id}:${card.version}`, might(state, card)] as const),
      ),
      army.flatMap((card) =>
        passiveMightReductions(state, card).map((reduction) => ({
          ...reduction,
          card,
          key: `${card.id}:${card.version}:${reduction.key}`,
        })),
      ),
    ] as const;
  });
  // Store complete snapshots before emitting; recursive observation must not duplicate events.
  mightyObservations.set(state, current);
  reductionObservations.set(
    state,
    new Map(reductions.map((reduction) => [reduction.key, reduction.amount])),
  );
  const batch: TriggerBatch = new Set();
  if (priorReductions)
    for (const reduction of reductions) {
      // Radiance patch notes: changing an existing negative component is not a new reduction.
      const added = (priorReductions.get(reduction.key) ?? 0) > 0 ? 0 : reduction.amount;
      if (added <= 0) continue;
      event(state, {
        type: "mightReduced",
        player: reduction.controller,
        source: reduction.source.id,
        card: reduction.card.id,
        amount: added,
        location: reduction.card.location,
      });
      emit(state, "mightReduce", reduction.controller, reduction.card, reduction.card.location, {
        batchSeen: batch,
      });
    }
  if (!previous) return;
  for (const card of units(state)) {
    const key = `${card.id}:${card.version}`;
    const before = previous.get(key),
      after = current.get(key)!;
    if (before === undefined || after === before) continue;
    event(state, {
      type: "mightChanged",
      ...(modification?.cards.has(card.id) ? { source: modification.source } : {}),
      player: card.controller,
      card: card.id,
      amount: after - before,
      location: card.location,
    });
    if (after < before) continue;
    if (before < 5 && after >= 5) {
      event(state, {
        type: "becameMighty",
        player: card.controller,
        card: card.id,
        location: card.location,
      });
      emit(state, "becomeMighty", card.controller, card, card.location, { batchSeen: batch });
    }
    emit(state, "mightIncrease", card.controller, card, card.location, {
      batchSeen: batch,
      mightChange: { before, after },
    });
  }
}
/** A nonzero negative effect is a reduction even if a passive offsets its final Might. */
function emitMightReductions(
  state: GameState,
  player: PlayerId,
  changes: readonly { card: CardInstance; amount: number }[],
  source: Source,
): void {
  const reduced = changes.filter(({ card, amount }) => card.zone === "board" && amount >= 1);
  // Complete the whole instruction before observers inspect simultaneous changes.
  refreshBoard(state, { source: source.id, cards: new Set(changes.map(({ card }) => card.id)) });
  const batch: TriggerBatch = new Set();
  for (const { card, amount } of reduced) {
    event(state, {
      type: "mightReduced",
      player,
      card: card.id,
      source: source.id,
      amount,
      location: card.location,
    });
    emit(state, "mightReduce", player, card, card.location, { batchSeen: batch });
  }
}
/** Reveal replacements execute with the reveal, without a separate chain item (370.1.b.1). */
export function reveal(state: GameState, card: CardInstance): void {
  event(state, { type: "revealed", card: card.id, cardId: card.cardId, player: card.owner });
  if (card.zone === "deck")
    state.players[card.owner].energy += definition(card).behavior?.revealedFromDeckEnergy ?? 0;
}
export const sourceOf = (card: CardInstance): Source => ({
  ...(card.unitGearEffects?.length
    ? { kinds: [...(definition(card).kinds ?? [definition(card).kind])] }
    : {}),
  paidCardEnergy: card.playPaidCardEnergy ? { ...card.playPaidCardEnergy } : undefined,
  shownOff: card.shownOff ? structuredClone(card.shownOff) : undefined,
  chosenTag: card.chosenTag,
  live: card.zone === "board",
  id: card.id,
  cardId: definition(card).id,
  location: card.location,
  version: card.version,
});
/** Freeze traits before a simultaneous departure removes auras and equipment. */
function departureSource(state: GameState, card: CardInstance): Source {
  const values: Partial<Record<Keyword, number>> = {};
  for (const name of keywords) {
    const value = keyword(state, card, name);
    if (value) values[name] = value;
  }
  return {
    ...sourceOf(card),
    lastKnown: {
      ...(hasCardKind(definition(card), "unit") ? { might: might(state, card) } : {}),
      energy: definition(card).cost.energy,
      keywords: values,
    },
  };
}
/** Location changes carry attachments without moving, exhausting or controlling them. */
export function setLocation(
  state: GameState,
  card: CardInstance,
  location: Location | undefined,
): void {
  card.location = location;
  for (const gear of attachments(state, card)) gear.location = location;
}
function copyUnitTraits(
  state: GameState,
  card: CardInstance,
  cardId: string,
  attachment?: CardInstance,
): void {
  if (!card.copyLayers) {
    card.preCopyAbilityTimestamp = card.abilityTimestamp;
    card.copyLayers = card.copiedCard ? [{ ...card.copiedCard }] : [];
  }
  const layer = {
    cardId,
    instance: state.nextId++,
    ...(attachment ? { attachment: { id: attachment.id, version: attachment.version } } : {}),
  };
  card.copyLayers.push(layer);
  card.copiedCard = { cardId, instance: layer.instance };
  card.abilityTimestamp = layer.instance;
}
function detach(state: GameState, card: CardInstance): void {
  if (!card.attachedTo) return;
  const unit = card.attachedTo.id;
  const host = state.cards[unit];
  if (host?.version === card.attachedTo.version && host.copyLayers) {
    host.copyLayers = host.copyLayers.filter(
      (layer) => layer.attachment?.id !== card.id || layer.attachment.version !== card.version,
    );
    const latest = host.copyLayers.at(-1);
    host.copiedCard = latest ? { cardId: latest.cardId, instance: latest.instance } : undefined;
    host.abilityTimestamp = latest?.instance ?? host.preCopyAbilityTimestamp;
  }
  card.attachedTo = undefined;
  card.copiedText = undefined;
  event(state, { type: "detached", card: card.id, source: unit, location: card.location });
}
export function attach(
  state: GameState,
  card: CardInstance,
  unit: CardInstance,
  actor: PlayerId,
): boolean {
  if (
    card.zone !== "board" ||
    unit.zone !== "board" ||
    definition(card).kind === "unit" ||
    definition(unit).kind !== "unit"
  )
    return false;
  if (card.attachedTo?.id === unit.id && card.attachedTo.version === unit.version) return false;
  detach(state, card);
  card.attachedTo = { id: unit.id, version: unit.version, turn: state.turn };
  setLocation(state, card, unit.location);
  event(state, {
    type: "attached",
    player: actor,
    card: card.id,
    source: unit.id,
    location: unit.location,
  });
  if (tags(state, card).includes("Equipment"))
    emit(state, "attachEquipment", actor, unit, unit.location);
  let copyFrom: CardInstance | undefined;
  if (definition(card).behavior?.copyHostFromFriendlyUnitOnAttach) {
    const options = units(state, card.controller)
      .filter((candidate) => candidate.id !== unit.id)
      .map((candidate) => candidate.id);
    if (options.length) {
      const choice = replacementDecision(state, {
        type: "cards",
        reason: "attachmentCopy",
        player: card.controller,
        options,
        min: 1,
        max: 1,
      });
      copyFrom = state.cards[choice.cards[0]];
    }
  }
  const copyId = copyFrom ? definition(copyFrom).id : undefined;
  if (copyId) {
    copyUnitTraits(state, unit, copyId, card);
    event(state, {
      type: "copied",
      player: actor,
      card: unit.id,
      source: copyFrom!.id,
      cardId: copyId,
    });
  }
  // Vendetta FAQ: Attach happens before Copy. The newly copied ability cannot see this attach.
  if (definition(card).behavior?.copyUnitTextOnAttach) {
    card.copiedText = { cardId: definition(unit).id, instance: state.nextId++ };
    event(state, { type: "textCopied", card: card.id, source: unit.id, player: actor });
  }
  return true;
}
export function clearDamage(card: CardInstance): void {
  card.damage = 0;
  card.damageBy = {};
}
export function markDamage(card: CardInstance, amount: number, player: PlayerId): void {
  if (amount <= 0) return;
  card.damage += amount;
  card.damagedThisTurn = true;
  const marked = (card.damageBy ??= {});
  marked[player] = (marked[player] ?? 0) + amount;
}
/** Record who performed a banish, independently of the card's owner/controller. */
export function recordBanish(
  state: GameState,
  card: CardInstance,
  player: PlayerId,
  source?: string,
): void {
  event(state, { type: "banished", card: card.id, player, source });
  emit(state, "banish", player, card, card.location);
}
function trashBanishSources(state: GameState, owner: PlayerId): CardInstance[] {
  return board(state, owner).filter(
    (source) =>
      !source.attachedTo &&
      rulesTextInstances(state, source).some(
        (text) => text.behavior.banishInsteadOfTrashExceptDeck,
      ),
  );
}
export function relocate(
  state: GameState,
  card: CardInstance,
  zone: Zone,
  location?: Location,
  context?: "resolutionComplete",
  departure?: { sources: Map<string, Source>; batch: TriggerBatch },
): void {
  if (
    zone === "trash" &&
    card.zone !== "deck" &&
    !definition(card).token &&
    hasAnyCardKind(definition(card), ["unit", "gear", "spell"]) &&
    trashBanishSources(state, card.owner).length
  ) {
    const owner = card.owner;
    relocate(state, card, "banished");
    recordBanish(state, card, owner);
    return;
  }
  // Core 391.3.a: replace a finalized spell's departure, except its own instructions.
  const banishPlayer = card.banishOnChainExit;
  if (
    card.zone === "chain" &&
    zone !== "chain" &&
    banishPlayer &&
    (context === "resolutionComplete" || state.resolution?.item.spell !== card.id)
  ) {
    card.banishOnChainExit = undefined;
    relocate(state, card, "banished");
    recordBanish(state, card, banishPlayer);
    return;
  }
  const recyclePlayer = card.recycleOnChainExit;
  if (
    card.zone === "chain" &&
    zone !== "chain" &&
    recyclePlayer &&
    (context === "resolutionComplete" || state.resolution?.item.spell !== card.id)
  ) {
    card.recycleOnChainExit = undefined;
    recycle(state, recyclePlayer, [card]);
    return;
  }
  // Departing objects evaluate their own leave-board triggers before changing zones (383.2.c.3).
  if (card.zone === "board" && zone !== "board")
    emit(state, "leaveBoard", card.controller, card, card.location, {
      batchSeen: departure?.batch,
      deathBatch: departure ? { sources: departure.sources } : undefined,
    });
  if (card.zone === "board" && zone !== "board") {
    for (const gear of attachments(state, card)) detach(state, gear);
    detach(state, card);
  }
  const p = state.players[card.owner];
  for (const list of [p.deck, p.runeDeck, p.hand, p.trash]) {
    const index = list.indexOf(card.id);
    if (index >= 0) list.splice(index, 1);
  }
  if (card.zone !== zone) {
    // Facedown identities become public before every zone departure (422.4).
    if (card.zone === "hidden") reveal(state, card);
    card.copiedCard = undefined;
    card.copyLayers = undefined;
    card.preCopyAbilityTimestamp = undefined;
    card.chosenTag = undefined;
    card.empowered = undefined;
    card.empowermentCount = 0;
    card.namedSpells = undefined;
    card.addedTags = [];
    card.controlBase = undefined;
    card.controlEffects = [];
    card.deathReplacements = [];
    card.nextDamagePreventions = [];
    card.damageDoublings = [];
    card.recycleOnChainExit = undefined;
    card.banishOnChainExit = undefined;
    card.movesThisTurn = 0;
    card.damagedThisTurn = false;
    card.conqueredThisTurn = false;
    card.cannotMoveBy = [];
    card.cannotMoveThisTurn = undefined;
    card.usedAbilities = [];
    card.abilityTimestamp = zone === "board" ? state.nextId++ : undefined;
    card.banishedPlayPermission = undefined;
    card.hiddenTurn = undefined;
    card.fromHidden = undefined;
    card.shownOff = undefined;
    card.playPaidCardEnergy = undefined;
    card.playedFrom = undefined;
    card.version++;
    clearDamage(card);
    card.buff = 0;
    card.mightCounters = undefined;
    card.stunned = false;
    card.modifiers = [];
    card.granted = {};
    card.assaultFromShield = undefined;
    card.grantedFlow = [];
    card.skipMoves = [];
    card.grantedTriggers = [];
    card.grantedActivated = [];
    card.enemyUntargetableThisTurn = false;
    card.baseMightThisTurn = undefined;
    card.baseMightSetAt = undefined;
    card.unitGearEffects = [];
    card.persistentGranted = {};
    card.combatGranted = {};
    if (zone !== "board" && zone !== "chain") card.controller = card.owner;
  }
  if (
    p.chosenChampion === card.id &&
    (concealsChampionSleeve(zone) || concealsChampionSleeve(card.zone))
  )
    p.championSleeveRemoved = true;
  card.zone = zone;
  expireCreatedLegends(state);
  setLocation(state, card, location);
  if (zone === "deck") p.deck.push(card.id);
  if (zone === "runeDeck") p.runeDeck.push(card.id);
  if (zone === "hand") p.hand.push(card.id);
  if (zone === "trash") p.trash.push(card.id);
  if (definition(card).token && zone !== "board" && zone !== "chain") {
    // Tokens can exist on the board or chain (186.1). Preserve tombstones elsewhere.
    card.zone = "removed";
    for (const list of [p.deck, p.runeDeck, p.hand, p.trash]) {
      const index = list.indexOf(card.id);
      if (index >= 0) list.splice(index, 1);
    }
  }
}
/** Each target occurrence is a choice; costs and resolution picks never call this. */
export function emitTargets(
  state: GameState,
  player: PlayerId,
  source: Source,
  targets: TargetRef[][],
  spell = false,
  ability?: Ability,
): boolean {
  let animationExpired = false;
  for (const effect of immediateEffects(ability?.effects ?? [])) {
    if (effect.type !== "animateGear" || effect.untilTurnEnd) continue;
    const chosen = targets[effect.target] ?? [];
    if (!chosen.length) continue;
    for (const card of Object.values(state.cards)) {
      if (!card.unitGearEffects?.length) continue;
      const previousCount = card.unitGearEffects.length;
      card.unitGearEffects = card.unitGearEffects.filter(
        (layer) =>
          layer.source.id !== source.id ||
          layer.source.version !== source.version ||
          chosen.some((ref) => ref.id === card.id && ref.version === card.version),
      );
      if (card.unitGearEffects.length < previousCount) animationExpired = true;
    }
  }
  const targetBatch = triggerBatchId(state, new Set<string>());
  for (const ref of targets.flat()) {
    event(state, { type: "targeted", player, card: ref.id, source: source.id, spell });
    const card = state.cards[ref.id];
    if (!card || card.version !== ref.version) continue;
    if (
      card.zone === "board" &&
      card.controller !== player &&
      ["unit", "gear"].includes(definition(card).kind) &&
      (spell ||
        (source.kinds
          ? source.kinds.includes("unit")
          : getGameplayCard(source.cardId).kind === "unit"))
    )
      state.players[player].enemyTargetsThisTurn =
        (state.players[player].enemyTargetsThisTurn ?? 0) + 1;
    if (
      card.zone === "board" &&
      card.controller !== player &&
      hasCardKind(definition(card), "unit")
    )
      state.players[player].enemyUnitTargetsThisTurn =
        (state.players[player].enemyUnitTargetsThisTurn ?? 0) + 1;
    emit(state, "target", player, card, card.location, {
      batchSeen: Object.assign(new Set<string>(), { eventId: targetBatch }),
      cause: {
        player,
        sources: [source],
        spell,
      },
    });
  }
  return animationExpired;
}
/** Target choices are events even when the spell is later countered (Core 383.4.b). */
export function emitSpellTargets(
  state: GameState,
  player: PlayerId,
  spell: string,
  targets: TargetRef[][],
): void {
  emitTargets(state, player, sourceOf(state.cards[spell]), targets, true);
  const chosen = [...new Map(targets.flat().map((ref) => [ref.id, ref])).values()];
  const history = (state.players[player].friendlySpellTargetLocations ??= []);
  // Battlefield abilities belong to their controller, independently of who targeted a unit.
  for (const controller of [state.turnPlayer, other(state.turnPlayer)]) {
    for (const field of state.battlefields) {
      if ((field.controller ?? state.turnPlayer) !== controller) continue;
      const friendlyHere = chosen.filter((ref) => {
        const card = state.cards[ref.id];
        return (
          card?.version === ref.version &&
          card.zone === "board" &&
          definition(card).kind === "unit" &&
          card.controller === player &&
          card.location === field.id
        );
      });
      if (!friendlyHere.length || history.includes(field.id)) continue;
      history.push(field.id);
      for (const trigger of getGameplayCard(field.cardId).behavior?.triggers ?? []) {
        if (trigger.event !== "spellTarget" || !trigger.firstFriendlySpellTargetHere) continue;
        state.triggers.push({
          order: state.nextId,
          id: `trigger:${state.nextId++}`,
          controller,
          eventPlayer: player,
          source: { id: field.id, cardId: field.cardId, location: field.id, version: 0 },
          subject: friendlyHere[0],
          // Core 383.1.b: the ability controller chooses one simultaneous first instance.
          subjectChoices: friendlyHere.length > 1 ? friendlyHere : undefined,
          ability: trigger,
        });
      }
    }
  }
}
/** Evaluate conditional clauses while the triggering object's relevant state is available. */
function triggerConditionMet(
  state: GameState,
  trigger: Trigger,
  controller: PlayerId,
  subject: CardInstance | undefined,
  location: Location | undefined,
  card: CardInstance | undefined,
  spellEnergySpent = 0,
): boolean {
  if (
    trigger.minimumSpellEnergySpent !== undefined &&
    spellEnergySpent < trigger.minimumSpellEnergySpent
  )
    return false;
  if (
    !conditionMet(
      state,
      trigger.condition,
      controller,
      subject,
      location,
      card,
      trigger.event === "play" ? subject?.id : undefined,
    )
  )
    return false;
  const filter = trigger.subject;
  if (
    filter &&
    (!subject ||
      (filter.kind && !hasCardKind(definition(subject), filter.kind)) ||
      (filter.kinds && !filter.kinds.some((kind) => hasCardKind(definition(subject), kind))) ||
      (filter.here && subject.location !== (card?.location ?? location)) ||
      (filter.battlefield && !state.battlefields.some((field) => field.id === subject.location)) ||
      (filter.token !== undefined && definition(subject).token !== filter.token) ||
      (filter.tag && !tags(state, subject).includes(filter.tag)) ||
      (filter.zone && subject.zone !== filter.zone) ||
      (filter.other && subject.id === card?.id) ||
      (filter.owner === "self" && subject.owner !== controller) ||
      (filter.owner === "opponent" && subject.owner === controller) ||
      !matchesControllerRelation(filter.relation, subject.controller === controller) ||
      (filter.buffed && !subject.buff) ||
      (filter.stunned && !subject.stunned) ||
      (filter.notTag && tags(state, subject).includes(filter.notTag)) ||
      (filter.minMight !== undefined && might(state, subject) < filter.minMight) ||
      (filter.mightGreaterThanOtherUnits &&
        units(state).some(
          (otherUnit) =>
            otherUnit.id !== subject.id && might(state, otherUnit) >= might(state, subject),
        )) ||
      (filter.minPower !== undefined && definition(subject).cost.power < filter.minPower) ||
      (filter.minEnergy !== undefined && definition(subject).cost.energy < filter.minEnergy) ||
      (filter.fromHidden && !subject.fromHidden) ||
      (filter.keyword && keyword(state, subject, filter.keyword) <= 0) ||
      (filter.outsideHand && (!subject.playedFrom || subject.playedFrom === "hand")) ||
      (filter.card &&
        (definition(subject).token ||
          !["unit", "gear", "spell"].includes(definition(subject).kind))))
  )
    return false;
  return true;
}
interface DeathBatch {
  sources: Map<string, Source>;
  priorUnitDeaths: Record<PlayerId, number>;
  priorBeginningUnitDeaths: Record<PlayerId, number>;
  units: CardInstance[];
}
interface TriggerBatch extends Set<string> {
  eventId?: number;
}
export function triggerBatchId(state: GameState, batch: TriggerBatch): number {
  return (batch.eventId ??= state.nextId++);
}

interface EmitOptions {
  batchSeen?: TriggerBatch;
  cause?: KillAttribution;
  additionalCostPaid?: boolean;
  deathknellBonus?: number;
  movement?: MovementContext;
  deathBatch?: Partial<DeathBatch>;
  departingAbilities?: readonly TriggeredAbilityOption[];
  spellPayment?: ChainItem["spellPayment"];
  mightChange?: { before: number; after: number };
  activatedBaseEnergy?: number;
  exhaustedUnits?: Readonly<Record<PlayerId, number>>;
  eventSubjects?: readonly TargetRef[];
  drawBatch?: { count: number; otherCards: number };
}

export function emit(
  state: GameState,
  type: TriggerEvent,
  player: PlayerId,
  subject?: CardInstance,
  location?: Location,
  options: EmitOptions = {},
): void {
  const {
    batchSeen = new Set<string>(),
    cause,
    additionalCostPaid = false,
    deathknellBonus = 0,
    movement,
    deathBatch,
    departingAbilities,
    spellPayment,
    mightChange,
    activatedBaseEnergy,
    exhaustedUnits,
    eventSubjects,
    drawBatch,
  } = options;
  let firstNonTokenUnitPlayHere = false;
  let firstUnitOrGearPlayHere = false;
  if (
    type === "play" &&
    subject &&
    location &&
    (hasCardKind(definition(subject), "unit") || hasCardKind(definition(subject), "gear"))
  ) {
    const history = (state.players[player].unitOrGearPlayLocations ??= []);
    firstUnitOrGearPlayHere = !history.includes(location);
    if (firstUnitOrGearPlayHere) history.push(location);
  }
  let firstNonTokenUnitDeathHere = false;
  if (
    type === "death" &&
    subject &&
    definition(subject).kind === "unit" &&
    !definition(subject).token &&
    location
  ) {
    const history = (state.players[player].nonTokenUnitDeathLocations ??= []);
    firstNonTokenUnitDeathHere = !history.includes(location);
    if (firstNonTokenUnitDeathHere) history.push(location);
  }
  if (
    type === "play" &&
    subject &&
    location &&
    definition(subject).kind === "unit" &&
    !definition(subject).token
  ) {
    const history = (state.players[player].nonTokenUnitPlayLocations ??= []);
    firstNonTokenUnitPlayHere = !history.includes(location);
    if (firstNonTokenUnitPlayHere) history.push(location);
  }
  // Leave-board hooks run before individual departures in a simultaneous batch; observe after
  // the complete batch instead, so a departing observer cannot see an intermediate board.
  if (type !== "leaveBoard" && type !== "becomeMighty" && type !== "mightIncrease")
    refreshBoard(state);
  const observers = board(state);
  if (
    (type === "death" || type === "discard") &&
    subject &&
    !observers.some((c) => c.id === subject.id)
  )
    observers.push(subject);
  observers.push(
    ...Object.values(state.cards).filter(
      (card) =>
        card.zone === "trash" &&
        definition(card).behavior?.triggers?.some(
          (trigger) => trigger.activeZone === "trash" && trigger.event === type,
        ),
    ),
  );
  const scoringBonus =
    (type === "conquer" || type === "hold") && location
      ? board(state, player)
          .filter((card) => !card.attachedTo && card.location === location)
          .reduce(
            (count, card) =>
              count +
              rulesTextInstances(state, card).filter(
                (text) => text.behavior.extraScoringTriggers === type,
              ).length,
            0,
          )
      : 0;
  const start = state.turnPlayer;
  for (const controller of [start, other(start)]) {
    for (const card of observers.filter(
      (card) => card.controller === controller && !card.attachedTo,
    )) {
      const abilities =
        card.id === subject?.id && departingAbilities
          ? departingAbilities
          : triggeredAbilities(state, card, type);
      for (const { id: index, trigger, grantedBy, rulesTextId } of abilities) {
        if (trigger.activeZone ? card.zone !== trigger.activeZone : card.zone === "trash") continue;
        if (
          trigger.cause === "spell" &&
          (!cause?.spell || (cause.controller ?? cause.player) !== controller)
        )
          continue;
        if (trigger.byController && player !== controller) continue;
        if (
          trigger.minimumOtherHandCardsAtDraw !== undefined &&
          (type !== "drawBatch" ||
            !drawBatch ||
            drawBatch.otherCards < trigger.minimumOtherHandCardsAtDraw)
        )
          continue;
        if (
          trigger.minimumExhaustedUnits !== undefined &&
          (type !== "exhaust" ||
            (exhaustedUnits?.[controller] ?? 0) < trigger.minimumExhaustedUnits)
        )
          continue;
        if (trigger.eventHere && (!location || card.location !== location)) continue;
        if (
          trigger.minimumBaseEnergy !== undefined &&
          (type === "useAbility"
            ? (activatedBaseEnergy ?? 0)
            : subject
              ? definition(subject).cost.energy
              : 0) < trigger.minimumBaseEnergy
        )
          continue;
        if (
          trigger.firstCardPlay &&
          (type !== "play" ||
            !subject ||
            definition(subject).token ||
            player !== controller ||
            state.players[controller].played !== 1)
        )
          continue;
        if (
          trigger.firstNonTokenGearPlay &&
          (type !== "play" ||
            !subject ||
            subject.controller !== controller ||
            definition(subject).token ||
            !hasCardKind(definition(subject), "gear") ||
            state.players[controller].nonTokenGearPlayedThisTurn !== 1)
        )
          continue;
        if (
          trigger.firstFriendlyUnitDeath &&
          (type !== "death" || !deathBatch || deathBatch.priorUnitDeaths?.[controller] !== 0)
        )
          continue;
        if (
          trigger.firstFriendlyBeginningDeath &&
          (type !== "death" ||
            !deathBatch ||
            deathBatch.priorBeginningUnitDeaths?.[controller] !== 0 ||
            !conditionMet(state, "yourBeginning", controller))
        )
          continue;
        if (
          trigger.requiresAdditionalCost !== undefined &&
          (trigger.requiresAdditionalCost !== additionalCostPaid || subject?.id !== card.id)
        )
          continue;
        // Own death conditions were checked before any simultaneous departure. Other
        // observers evaluate after the event, including whether they still exist (383.2.c).
        const ownDeathChecked =
          type === "death" &&
          card.id === subject?.id &&
          departingAbilities !== undefined &&
          !trigger.activeZone &&
          (trigger.scope ?? "self") === "self";
        if (
          !triggerMatchesEvent(trigger, type) ||
          (!ownDeathChecked &&
            !triggerConditionMet(
              state,
              trigger,
              controller,
              subject,
              location,
              card,
              spellPayment?.player === controller ? spellPayment.energy : 0,
            ))
        )
          continue;
        if (trigger.moveFromHere && (type !== "move" || movement?.origin !== card.location))
          continue;
        if (
          trigger.moveFromBattlefield &&
          (type !== "move" || !state.battlefields.some((field) => field.id === movement?.origin))
        )
          continue;
        if (
          type === "mightIncrease" &&
          trigger.mightThreshold !== undefined &&
          (!mightChange ||
            mightChange.before >= trigger.mightThreshold ||
            mightChange.after < trigger.mightThreshold)
        )
          continue;
        const scope = trigger.scope ?? "self";
        // Departing cards retain their own discard/death triggers, not board-only
        // abilities that observe other events (Core Rules 383.2.c).
        if (
          scope !== "self" &&
          !trigger.activeZone &&
          !["board", "legend"].includes(state.cards[card.id]?.zone)
        )
          continue;
        const eventPlayer = trigger.eventPlayer === "movementActor" ? movement?.actor : player;
        if (eventPlayer === undefined) continue;
        const applies =
          scope === "any" ||
          (type === "showdown" && scope === "self"
            ? card.location === location
            : scope === "friendly" || scope === "enemy"
              ? scope === "friendly"
                ? eventPlayer === controller
                : eventPlayer !== controller
              : subject
                ? subject.id === card.id
                : card.controller === player &&
                  (["conquer", "hold", "winCombat"].includes(type)
                    ? card.location === location
                    : true));
        if (!applies) continue;
        if (trigger.oncePerTurn && triggerPerformed(state, card, index)) continue;
        const key = `${card.id}:${card.version}:${index}`;
        if (
          (trigger.oncePerEvent ||
            trigger.firstFriendlyUnitDeath ||
            trigger.firstFriendlyBeginningDeath) &&
          batchSeen.has(key)
        )
          continue;
        batchSeen.add(key);
        const playEffect = type === "play" && subject?.id === card.id && !!card.fromHidden;
        const eventSubjectAfterEvent =
          (type === "death" || type === "discard") &&
          subject &&
          state.cards[subject.id]?.version !== subject.version
            ? state.cards[subject.id]
            : undefined;
        const departed =
          (type === "death" || type === "discard") &&
          subject?.id === card.id &&
          state.cards[card.id]?.version !== card.version
            ? state.cards[card.id]
            : undefined;
        const subjectChoices =
          trigger.firstFriendlyUnitDeath || trigger.firstFriendlyBeginningDeath
            ? deathBatch?.units
                ?.filter((unit) => unit.controller === controller && unit.id !== card.id)
                .map((unit) => ({ id: unit.id, version: unit.version }))
            : undefined;
        const copies =
          1 +
          (trigger.deathknell ? deathknellBonus : 0) +
          (controller === player ? scoringBonus : 0);
        for (let copy = 0; copy < copies; copy++)
          state.triggers.push({
            batch: triggerBatchId(state, batchSeen),
            order: state.nextId,
            id: `trigger:${state.nextId++}`,
            abilityId: index,
            controller,
            eventLocation: location,
            eventSubjectEnergy: subject ? definition(subject).cost.energy : undefined,
            movement,
            subjectChoices:
              subjectChoices && subjectChoices.length > 1 ? subjectChoices : undefined,
            source: {
              ...((type === "leaveBoard" || type === "death") && subject?.id === card.id
                ? (deathBatch?.sources?.get(card.id) ?? departureSource(state, card))
                : sourceOf(card)),
              eventLocation: location,
              linkedCards: eventSubjects ? [...eventSubjects] : undefined,
              movement,
              linkSource: grantedBy,
              rulesTextId,
              afterEvent: departed ? { zone: departed.zone, version: departed.version } : undefined,
              eventSubjectAfterEvent: eventSubjectAfterEvent
                ? {
                    id: eventSubjectAfterEvent.id,
                    version: eventSubjectAfterEvent.version,
                    zone: eventSubjectAfterEvent.zone,
                  }
                : undefined,
              live:
                type !== "leaveBoard" &&
                state.cards[card.id]?.zone === "board" &&
                state.cards[card.id]?.version === card.version,
              requiresSourceOnBoard: playEffect,
            },
            subject:
              subject && !["deck", "runeDeck", "hand", "hidden"].includes(subject.zone)
                ? { id: subject.id, version: subject.version }
                : undefined,
            ability: playEffect
              ? {
                  ...trigger,
                  targets: trigger.targets?.map((spec) =>
                    spec.zone === "trash" || spec.kind === "battlefield" || spec.elsewhere
                      ? spec
                      : { ...spec, playedHere: true },
                  ),
                }
              : trigger,
          });
      }
    }
    // Expiration assigns a new array. This loop retains the original event batch.
    for (const delayed of state.delayedTriggers ?? []) {
      if (delayed.controller !== controller || delayed.event !== type) continue;
      if (delayed.eventPlayer && delayed.eventPlayer !== player) continue;
      if (type === "main" && controller !== player) continue;
      const delayedSubject =
        (type === "winCombat" || type === "end") && delayed.subject
          ? state.cards[delayed.subject.id]
          : subject;
      if (type === "end" && delayed.subject && delayedSubject?.zone !== "board") continue;
      if (
        type === "winCombat" &&
        (!delayedSubject ||
          delayedSubject.zone !== "board" ||
          delayedSubject.controller !== player ||
          delayedSubject.location !== location)
      )
        continue;
      if (
        delayed.filter &&
        (!delayedSubject ||
          !matches(state, delayedSubject, delayed.filter, controller, delayed.source))
      )
        continue;
      if (type === "damage" && (!subject || definition(subject).kind !== "unit")) continue;
      if (
        delayed.subject &&
        (delayed.subject.id !== delayedSubject?.id ||
          delayed.subject.version !== delayedSubject.version)
      )
        continue;
      state.triggers.push({
        batch: triggerBatchId(state, batchSeen),
        order: state.nextId,
        id: `trigger:${state.nextId++}`,
        controller,
        source: structuredClone(delayed.source),
        eventLocation: delayed.eventLocation,
        ability: delayed.ability,
        remembered: delayed.remembered ? structuredClone(delayed.remembered) : undefined,
        subject: delayedSubject
          ? { id: delayedSubject.id, version: delayedSubject.version }
          : undefined,
      });
      if (delayed.remaining !== undefined) delayed.remaining--;
      if (delayed.once || delayed.remaining === 0)
        state.delayedTriggers = state.delayedTriggers!.filter((entry) => entry.id !== delayed.id);
    }
    if (type === "move" && movement && subject && definition(subject).kind === "unit") {
      for (const field of state.battlefields.filter(
        (field) =>
          field.id === movement.origin && (field.controller ?? state.turnPlayer) === controller,
      )) {
        for (const trigger of getGameplayCard(field.cardId).behavior?.triggers ?? []) {
          if (trigger.event !== "move" || !trigger.moveFromHere) continue;
          state.triggers.push({
            batch: triggerBatchId(state, batchSeen),
            order: state.nextId,
            id: `trigger:${state.nextId++}`,
            controller,
            source: { id: field.id, cardId: field.cardId, location: field.id, version: 0 },
            subject: { id: subject.id, version: subject.version },
            movement,
            ability: trigger,
          });
        }
      }
    }
    if (type === "play" || type === "return" || type === "hide" || type === "death") {
      for (const field of state.battlefields) {
        for (const trigger of getGameplayCard(field.cardId).behavior?.triggers ?? []) {
          const abilityController =
            trigger.battlefieldController === "eventPlayer" ? player : field.controller;
          if (abilityController !== controller) continue;
          if (
            trigger.event !== type ||
            (trigger.firstUnitOrGearPlayHere &&
              (!firstUnitOrGearPlayHere || field.id !== location)) ||
            (trigger.eventHere && field.id !== location) ||
            (trigger.firstNonTokenUnitDeathHere &&
              (!firstNonTokenUnitDeathHere || field.id !== location)) ||
            (trigger.firstNonTokenUnitPlayHere &&
              (!firstNonTokenUnitPlayHere || field.id !== location)) ||
            (trigger.scope === "enemy" ? player === controller : player !== controller) ||
            !triggerConditionMet(
              state,
              trigger,
              controller,
              subject,
              field.id,
              undefined,
              spellPayment?.player === controller ? spellPayment.energy : 0,
            )
          )
            continue;
          state.triggers.push({
            batch: triggerBatchId(state, batchSeen),
            order: state.nextId,
            id: `trigger:${state.nextId++}`,
            controller,
            eventPlayer: player,
            source: {
              id: field.id,
              cardId: field.cardId,
              location: field.id,
              version: 0,
              linkedSubject: subject ? { id: subject.id, version: subject.version } : undefined,
            },
            subject: subject ? { id: subject.id, version: subject.version } : undefined,
            ability: trigger,
          });
        }
      }
    }
    if (type === "begin" || (location && (type === "conquer" || type === "hold"))) {
      for (const field of state.battlefields.filter(
        (field) =>
          (type === "begin" || field.id === location) &&
          (field.controller ?? state.turnPlayer) === controller,
      )) {
        for (const trigger of getGameplayCard(field.cardId).behavior?.triggers ?? []) {
          if (
            triggerMatchesEvent(trigger, type) &&
            (!trigger.byController || field.controller === player) &&
            conditionMet(state, trigger.condition, controller, undefined, field.id)
          )
            for (let copy = 0; copy <= scoringBonus; copy++)
              state.triggers.push({
                batch: triggerBatchId(state, batchSeen),
                order: state.nextId,
                id: `trigger:${state.nextId++}`,
                controller,
                eventPlayer: player,
                source: { id: field.id, cardId: field.cardId, location: field.id, version: 0 },
                ability: trigger,
              });
        }
      }
    }
  }
}
/** Assign the result of timestamp-ordered control effects without changing the object. */
function changeController(state: GameState, card: CardInstance, controller: PlayerId): void {
  if (card.controller === controller) return;
  card.controller = controller;
  event(state, { type: "controlChanged", card: card.id, player: controller });
  const field = state.battlefields.find((field) => field.id === card.location);
  if (
    definition(card).kind === "unit" &&
    field &&
    !field.contested &&
    field.controller !== controller
  )
    field.contested = controller;
}
/** Delayed passive control windows end without using the chain (391.4, 359.3.e.16). */
function expireControlEffects(state: GameState): void {
  for (const card of board(state)) {
    const effects = card.controlEffects;
    if (!effects?.some((effect) => effect.untilSourceLeaves)) continue;
    const active = effects.filter((effect) => {
      const ref = effect.untilSourceLeaves;
      if (!ref) return true;
      const source = state.cards[ref.id];
      return source?.zone === "board" && source.version === ref.version;
    });
    if (active.length === effects.length) continue;
    card.controlEffects = active;
    changeController(state, card, active.at(-1)?.controller ?? card.controlBase ?? card.owner);
  }
}
function recall(state: GameState, card: CardInstance): void {
  setLocation(state, card, base(card.controller));
  event(state, {
    type: "recalled",
    card: card.id,
    player: card.controller,
    location: card.location,
  });
}

export function queuePlay(
  state: GameState,
  card: CardInstance,
  controller: PlayerId,
  options: Pick<
    PendingPlay,
    | "ignoreCost"
    | "spellReplay"
    | "replayingResolution"
    | "energyDiscount"
    | "location"
    | "replayToOriginalLocation"
    | "locationRequirements"
    | "additionalLocation"
    | "cost"
    | "recycleAfter"
    | "banishAfter"
    | "afterPlay"
    | "tokenEntry"
    | "createdOnChain"
  > = {},
): void {
  if (card.zone === "removed") return;
  // A created spell already exists on the chain. Check play restrictions when its
  // pending item finalizes, after the creating instruction has finished resolving.
  if (!options.createdOnChain) {
    if (!definition(card).token && state.players[controller].cannotPlay) return;
    if (
      definition(card).kind === "spell" &&
      (state.players[controller].cannotPlaySpells ||
        spellNameForbidden(state, controller, definition(card).name))
    )
      return;
  }
  const original = structuredClone(card);
  const list =
    original.zone === "trash"
      ? state.players[original.owner].trash
      : original.zone === "hand"
        ? state.players[original.owner].hand
        : undefined;
  const originalIndex = list?.indexOf(card.id);
  relocate(state, card, "chain");
  card.controller = controller;
  (state.pendingPlays ??= []).push({
    id: `pending:${state.nextId}`,
    order: state.nextId++,
    controller,
    card: card.id,
    ...options,
    original,
    originalIndex,
  });
  event(state, { type: "playPending", player: controller, card: card.id });
}

/** Link a successful play to its follow-up ability without choosing either object again. */
export function emitAfterPlay(
  state: GameState,
  card: CardInstance,
  continuation?: PlayContinuation,
  batch?: TriggerBatch,
): void {
  if (!continuation) return;
  const subject = { id: card.id, version: card.version };
  state.triggers.push({
    order: state.nextId,
    id: `trigger:${state.nextId++}`,
    ...continuation,
    batch: triggerBatchId(state, batch ?? new Set()),
    source: { ...continuation.source, linkedSubject: subject, linkedCards: [subject] },
    subject,
  });
}

function beginInspection(
  state: GameState,
  continuation: InspectionState["continuation"],
  actor: PlayerId,
): void {
  state.resolution!.inspection = {
    continuation,
    replacements: continuation.cards
      .filter((id) => {
        const card = state.cards[id];
        return card.owner === actor && definition(card).behavior?.passive === "inspectBanishPlay";
      })
      .map((id) => ({ id, version: state.cards[id].version })),
  };
}

function applyInspectionDecision(
  state: GameState,
  card: CardInstance,
  decision: "keep" | "banish" | "play",
): void {
  if (decision === "keep") return;
  relocate(state, card, "banished");
  event(state, { type: "banished", player: card.owner, card: card.id, cardId: card.cardId });
  emit(state, "banish", card.owner, card, card.location);
  if (decision === "play")
    queuePlay(state, card, card.owner, { cost: { energy: 0, power: 1, domains: [] } });
}

/** Replace the instruction before choosing the cards it reveals (370.1.c, 370.2).
 * Each Hatchling applies once; its private look can itself invoke Nocturne.
 */
function prepareDeckReveal(state: GameState, player: PlayerId, owner: PlayerId): void {
  const sources = board(state, player).flatMap((card) =>
    Array.from({ length: passiveCount(state, card, "predictBeforeReveal") }, () => card),
  );
  for (const source of sources) {
    const id = state.players[owner].deck[0];
    if (!id) break;
    const card = state.cards[id];
    const version = card.version;
    event(state, {
      type: "lookedAtDeck",
      player: owner,
      actor: player,
      source: source.id,
      amount: 1,
    });
    if (card.owner === player && definition(card).behavior?.passive === "inspectBanishPlay") {
      const action = replacementDecision(state, {
        type: "inspectReplacement",
        player,
        cards: [id],
      });
      applyInspectionDecision(state, card, action.decision);
    }
    // "It" is the card just looked at, not a new top card after Nocturne leaves.
    if (card.zone !== "deck" || card.version !== version) continue;
    const action = replacementDecision(state, {
      type: "cards",
      reason: "predict",
      player,
      options: [id],
      min: 0,
      max: 1,
    });
    if (action.cards.length) recycle(state, player, [card]);
  }
}

export function inspectReplacement(
  state: GameState,
  cardId: string,
  decision: "keep" | "banish" | "play",
): void {
  const inspection = state.resolution?.inspection;
  requireLegal(
    state.prompt?.type === "inspectReplacement" &&
      state.prompt.cards.includes(cardId) &&
      inspection,
    "Choose an available inspection replacement",
  );
  requireLegal(
    ["keep", "banish", "play"].includes(decision),
    "Choose an inspection replacement decision",
  );
  inspection.replacements = inspection.replacements.filter((ref) => ref.id !== cardId);
  applyInspectionDecision(state, state.cards[cardId], decision);
  state.prompt = undefined;
}

function resumeInspection(state: GameState): boolean {
  const resolution = state.resolution!;
  const inspection = resolution.inspection!;
  inspection.replacements = inspection.replacements.filter(
    (ref) => state.cards[ref.id].zone === "deck" && state.cards[ref.id].version === ref.version,
  );
  if (inspection.replacements.length) {
    const player = state.cards[inspection.replacements[0].id].owner;
    state.prompt = {
      type: "inspectReplacement",
      player,
      cards: inspection.replacements
        .filter((ref) => state.cards[ref.id].owner === player)
        .map((ref) => ref.id),
    };
    return false;
  }
  const continuation = inspection.continuation;
  continuation.cards = continuation.cards.filter((id) => state.cards[id].zone === "deck");
  resolution.inspection = undefined;
  if (continuation.type === "predict") {
    if (continuation.cards.length)
      state.prompt = {
        type: "cards",
        player: continuation.player,
        reason: "predict",
        options: continuation.cards,
        min: 0,
        max: 1,
      };
  } else {
    continuation.options = continuation.options.filter((id) => continuation.cards.includes(id));
    if (
      !continuation.options.length ||
      (!continuation.optional && continuation.max === 1 && continuation.options.length === 1)
    )
      finishInspection(state, continuation, continuation.options);
    else state.prompt = continuation;
  }
  return !state.prompt;
}

/** Cards stay in their original deck while inspected. Only the explicit selection changes zones. */
export function finishInspection(
  state: GameState,
  inspection: DeckInspection,
  ids: readonly string[],
  order?: readonly string[],
): void {
  const resolution = state.resolution;
  requireLegal(resolution, "No deck inspection is resolving");
  requireLegal(
    ids.length <= inspection.max &&
      new Set(ids).size === ids.length &&
      (inspection.optional || !inspection.options.length || ids.length === 1) &&
      ids.every((id) => inspection.options.includes(id)),
    "Choose a card from the inspected cards",
  );
  const remaining = inspection.cards.filter((id) => !ids.includes(id));
  const ordered = order ?? (remaining.length <= 1 ? remaining : undefined);
  if (inspection.orderRemainder)
    requireLegal(
      ordered &&
        ordered.length === remaining.length &&
        new Set(ordered).size === ordered.length &&
        ordered.every((id) => remaining.includes(id)),
      "Order all remaining inspected cards",
    );
  else requireLegal(order === undefined, "This inspection does not reorder cards");
  if (inspection.revealSelection)
    for (const owner of new Set(ids.map((id) => state.cards[id].owner)))
      prepareDeckReveal(state, inspection.player, owner);
  const selected = ids.map((id) => state.cards[id]).filter((card) => card.zone === "deck");
  const next = resolution.remaining[0];
  const recyclesRemainder =
    inspection.destination === "draw" &&
    inspection.revealSelection &&
    inspection.max === 1 &&
    next?.type === "recycleCards" &&
    typeof next.to === "object" &&
    "selected" in next.to &&
    next.to.selected === inspection.remainder;
  let inspectionDrawSequence: number | undefined;
  if (inspection.revealSelection) for (const card of selected) reveal(state, card);
  if (inspection.destination === "recycle") recycle(state, inspection.player, selected);
  else if (inspection.destination)
    for (const card of selected) {
      relocate(state, card, inspection.destination === "draw" ? "hand" : inspection.destination);
      if (inspection.destination === "banished")
        recordBanish(state, card, resolution.item.controller);
      if (inspection.destination === "draw")
        inspectionDrawSequence = recordDraw(
          state,
          card.owner,
          inspection.revealSelection ? card : undefined,
        );
    }
  if (inspection.destination === "draw")
    for (const owner of new Set(selected.map((card) => card.owner)))
      recordDrawBatch(
        state,
        owner,
        selected.filter((card) => card.owner === owner),
      );
  resolution.selections ??= {};
  if (inspection.key)
    resolution.selections[inspection.key] = selected.map((card) => ({
      id: card.id,
      version: card.version,
    }));
  const deckRemainder = remaining.filter((id) => state.cards[id].zone === "deck");
  resolution.selections[inspection.remainder] = deckRemainder.map((id) => ({
    id,
    version: state.cards[id].version,
  }));
  // The next instruction immediately recycles these Main Deck cards. Send
  // their count and an optional reference to the public draw, with no faces.
  if (recyclesRemainder && deckRemainder.length)
    event(state, {
      type: "inspectionRecycle",
      player: state.cards[deckRemainder[0]!]!.owner,
      amount: deckRemainder.length,
      inspectionDrawSequence,
    });
  if (inspection.orderRemainder && ordered?.length) {
    const deck = state.players[state.cards[ordered[0]].owner].deck;
    const stillInDeck = ordered.filter((id) => state.cards[id].zone === "deck");
    for (const id of stillInDeck) deck.splice(deck.indexOf(id), 1);
    deck.unshift(...stillInDeck);
  }
}

/** Return as a game instruction, distinct from drawing or other transfers into a hand. */
export function returnCards(state: GameState, cards: readonly CardInstance[]): void {
  const snapshots = cards.map((card) => structuredClone(card));
  const departure = {
    sources: new Map(cards.map((card) => [card.id, departureSource(state, card)])),
    batch: new Set<string>(),
  };
  for (const card of cards) relocate(state, card, "hand", undefined, undefined, departure);
  const batchSeen = new Set<string>();
  for (const original of snapshots) {
    const card = state.cards[original.id];
    // Core 186.1: a token enters the destination before immediately ceasing to exist.
    if (
      original.zone === "hand" ||
      (card.zone !== "hand" && !(definition(original).token && card.zone === "removed"))
    )
      continue;
    event(state, {
      type: "returned",
      publicDeparture: ["board", "trash", "banished", "chain", "champion", "legend"].includes(
        original.zone,
      ),
      player: card.owner,
      card: card.id,
      location: original.location,
    });
    emit(state, "return", card.owner, original, original.location, { batchSeen });
  }
}

export function recycle(
  state: GameState,
  player: PlayerId,
  cards: CardInstance[],
  runeOrders?: Partial<Record<PlayerId, string[]>>,
): void {
  const snapshots = cards.map((card) => structuredClone(card));
  for (const owner of ["p1", "p2"] as const) {
    const owned = cards.filter((card) => card.owner === owner);
    for (const card of shuffle(
      state,
      owned.filter((card) => definition(card).kind !== "rune"),
    ))
      relocate(state, card, "deck");
    const runes = owned.filter((card) => definition(card).kind === "rune");
    const order = runeOrders?.[owner];
    if (order) runes.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    for (const card of runes) relocate(state, card, "runeDeck");
  }
  const batchSeen = new Set<string>();
  for (const card of snapshots) {
    event(state, {
      type: "recycled",
      deck: definition(card).kind === "rune" ? "runeDeck" : "deck",
      player: card.owner,
      amount: 1,
      card: ["board", "trash", "banished", "chain"].includes(card.zone) ? card.id : undefined,
    });
    emit(state, "recycle", card.owner, card, card.location, { batchSeen });
  }
}
/** Ordering is part of resolving the recycle action; no objects leave until all owners decide. */
function resumeRecycling(state: GameState): void {
  const resolution = state.resolution;
  const recycling = resolution?.recycling;
  if (!resolution || !recycling) return;
  const cards = recycling.cards.flatMap((ref) => {
    const card = state.cards[ref.id];
    return card?.version === ref.version ? [card] : [];
  });
  const owner = recycling.owners[0];
  if (owner) {
    state.prompt = {
      type: "recycleOrder",
      player: owner,
      cards: cards
        .filter((card) => card.owner === owner && definition(card).kind === "rune")
        .map((card) => card.id),
    };
    return;
  }
  resolution.recycling = undefined;
  recycle(state, recycling.player, cards, recycling.runeOrders);
}
function beginRecycling(state: GameState, player: PlayerId, cards: CardInstance[]): void {
  requireLegal(state.resolution, "No resolving recycle effect");
  state.resolution.recycling = {
    player,
    cards: cards.map((card) => ({ id: card.id, version: card.version })),
    owners: [state.turnPlayer, other(state.turnPlayer)].filter(
      (owner) =>
        cards.filter((card) => card.owner === owner && definition(card).kind === "rune").length > 1,
    ),
    runeOrders: {},
  };
  resumeRecycling(state);
}
export function finishRecycleOrder(state: GameState, cards: string[]): void {
  const prompt = state.prompt;
  const recycling = state.resolution?.recycling;
  requireLegal(prompt?.type === "recycleOrder" && recycling, "No rune recycle order pending");
  requireLegal(
    cards.length === prompt.cards.length &&
      new Set(cards).size === cards.length &&
      cards.every((id) => prompt.cards.includes(id)),
    "Order every recycled rune exactly once",
  );
  recycling.runeOrders[prompt.player] = cards;
  recycling.owners.shift();
  state.prompt = undefined;
  resumeRecycling(state);
}
export function discard(state: GameState, cards: CardInstance[]): void {
  const snapshots = cards.map((card) => structuredClone(card));
  const discarded = new Set<string>();
  for (const card of cards) {
    relocate(state, card, "trash");
    if (card.zone !== "trash") continue;
    discarded.add(card.id);
    state.players[card.owner].discardedThisTurn =
      (state.players[card.owner].discardedThisTurn ?? 0) + 1;
    event(state, { type: "discarded", card: card.id, player: card.owner });
  }
  const batchSeen = new Set<string>();
  for (const card of snapshots.filter((card) => discarded.has(card.id)))
    emit(state, "discard", card.controller, card, card.location, { batchSeen });
}
function counterProtected(state: GameState, player: PlayerId): boolean {
  return board(state, player).some(
    (card) =>
      card.empowered &&
      !card.attachedTo &&
      rulesTextInstances(state, card).some((text) => text.behavior.empoweredCounterProtection),
  );
}
/** Resolve competing replacements before applying a chosen harmful event (Core 438). */
function replaceHarm(
  state: GameState,
  item: ChainItem,
  card: CardInstance,
  initial: HarmChange,
): HarmChange {
  let change = initial;
  if ((change.type === "might" && change.amount === 0) || (change.type === "stun" && card.stunned))
    return change;
  if (
    card.zone !== "board" ||
    !item.targets.flat().some((ref) => ref.id === card.id && ref.version === card.version)
  )
    return change;
  const applied = new Set<string>();
  while (change.type !== "might" || change.amount < 0) {
    const options: HarmReplacementOption[] = [];
    if (change.type === "might")
      for (const source of board(state, item.controller)) {
        if (!source.empowered || source.attachedTo) continue;
        for (const text of rulesTextInstances(state, source)) {
          const amount = text.behavior.empoweredChosenMightReduction;
          const id = `${source.id}:${source.version}:${text.id ?? "native"}:reduce`;
          if (amount && !applied.has(id))
            options.push({ id, source: source.id, kind: "extraReduction", amount });
        }
      }
    if (card.empowered && !card.attachedTo)
      for (const text of rulesTextInstances(state, card)) {
        const amount = text.behavior.empoweredChosenHarmMightBonus;
        const id = `${card.id}:${card.version}:${text.id ?? "native"}:replace`;
        if (amount && !applied.has(id))
          options.push({ id, source: card.id, kind: "replaceWithMight", amount });
      }
    if (!options.length) break;
    const choice =
      options.length === 1
        ? options[0]
        : (() => {
            const answer = replacementDecision(state, {
              type: "harmReplacement",
              player: card.controller,
              unit: card.id,
              change,
              options,
            });
            return options.find((option) => option.id === answer.replacement)!;
          })();
    applied.add(choice.id);
    event(state, {
      type: "harmReplaced",
      card: card.id,
      source: choice.source,
      amount: choice.amount,
      player: card.controller,
    });
    if (choice.kind === "replaceWithMight") change = { type: "might", amount: choice.amount };
    else if (change.type === "might") {
      const amount = change.amount - choice.amount;
      change = {
        ...change,
        amount:
          change.minimum === undefined
            ? amount
            : Math.max(amount, Math.min(0, change.minimum - effectiveMight(state, card))),
      };
    }
  }
  return change;
}
/** Disempower is shared by effects and cost payments. */
export function disempower(
  state: GameState,
  card: CardInstance,
  player: PlayerId,
  source?: string,
): void {
  if (!["board", "legend"].includes(card.zone) || !card.empowered) return;
  const remaining = Math.max(0, empowermentCount(card) - 1);
  card.empowermentCount = remaining;
  card.empowered = remaining > 0;
  event(state, { type: "disempowered", card: card.id, player, source });
}

/** Exhausting an already-exhausted object and exhausted entry are not transitions. */
export function exhaust(state: GameState, player: PlayerId, cards: CardInstance[]): void {
  const changed = [...new Set(cards)].filter((card) => card.ready);
  for (const card of changed) card.ready = false;
  const batchSeen = new Set<string>();
  const exhaustedUnits: Record<PlayerId, number> = { p1: 0, p2: 0 };
  for (const card of changed)
    if (hasCardKind(definition(card), "unit")) exhaustedUnits[card.controller]++;
  for (const card of changed) {
    event(state, { type: "exhausted", card: card.id, player });
    emit(state, "exhaust", player, card, card.location, { batchSeen, exhaustedUnits });
  }
}
export function ready(
  state: GameState,
  player: PlayerId,
  cards: CardInstance[],
  fromEffect = true,
): void {
  const preventUnitReady =
    state.startPhase === "awaken" &&
    board(state).some(
      (source) =>
        !source.attachedTo &&
        rulesTextInstances(state, source).some((text) => text.behavior.preventUnitAwaken),
    );
  const changed = cards.filter(
    (card) =>
      !card.ready &&
      (!preventUnitReady || !hasCardKind(definition(card), "unit")) &&
      !rulesTextInstances(state, card).some((text) => text.behavior.cannotReady) &&
      !(
        fromEffect &&
        ["unit", "gear"].includes(definition(card).kind) &&
        warded(state, card.controller)
      ),
  );
  for (const card of changed) card.ready = true;
  const batchSeen = new Set<string>();
  for (const card of changed) {
    event(state, { type: "readied", card: card.id, player });
    emit(state, "ready", player, card, card.location, { batchSeen });
  }
}
export function spendBuffs(state: GameState, player: PlayerId, ids: readonly string[]): void {
  requireLegal(canSpendBuffs(state, player, ids), "Not enough controlled buffs to spend");
  for (const id of ids) state.cards[id].buff--;
  for (const id of ids) {
    event(state, { type: "buffSpent", card: id, player, amount: 1 });
    emit(state, "spendBuff", player, state.cards[id], state.cards[id].location);
  }
}
export function kill(
  state: GameState,
  cards: CardInstance[],
  attribute?: (card: CardInstance) => KillAttribution | undefined,
  applied: ReadonlySet<string> = new Set(),
): CardInstance[] {
  // Apply replacements before any unmodified simultaneous death (370.4, 373.1.a).
  // Each nested replacement inherits its ancestors, preventing recursive reuse (370.2).
  const pending = new Map(
    cards.filter((card) => canBeKilled(state, card)).map((card) => [card.id, card]),
  );
  const declined = new Set<string>();
  const completedSequences = new Set<string>();
  let sequence: string | undefined;
  const trashReplacements = board(state)
    .filter(
      (source) =>
        !source.attachedTo &&
        rulesTextInstances(state, source).some(
          (text) => text.behavior.banishInsteadOfTrashExceptDeck,
        ),
    )
    .map((source) => ({
      id: `trashReplacement:${source.id}:${source.version}`,
      source: source.id,
      version: source.version,
      controller: source.controller,
    }));
  while (true) {
    let options: DeathReplacementOption[] = [];
    // Rebuild after each replacement, but avoid rescanning the board for every dying unit.
    const permanents = board(state);
    const attachedReplacements = permanents.filter(
      (gear) =>
        gear.attachedTo &&
        definition(gear).behavior?.attachment?.deathReplacement?.type === "sacrificeEquipment",
    );
    const nativeReplacements = permanents.flatMap((source) => {
      return source.attachedTo
        ? []
        : rulesTextInstances(state, source).flatMap((text) =>
            text.behavior.deathReplacement
              ? [{ source, replacement: text.behavior.deathReplacement, textId: text.id }]
              : [],
          );
    });
    for (const card of pending.values()) {
      if (card.zone !== "board") {
        pending.delete(card.id);
        continue;
      }
      if (!definition(card).token && hasAnyCardKind(definition(card), ["unit", "gear", "spell"]))
        for (const replacement of trashReplacements) {
          const source = state.cards[replacement.source];
          if (
            card.owner === replacement.controller &&
            !applied.has(replacement.id) &&
            (sequence === replacement.id ||
              (source.zone === "board" && source.version === replacement.version))
          )
            options.push({
              id: replacement.id,
              unit: card.id,
              source: replacement.source,
              controller: replacement.controller,
              kind: "banish",
            });
        }
      if (definition(card).kind !== "unit") continue;
      if (state.showdown?.combat) {
        const field = state.battlefields.find((field) => field.id === card.location);
        const replacement = field && getGameplayCard(field.cardId).behavior?.battlefieldDeathRecall;
        if (field && replacement) {
          const id = `replacement:battlefield:${field.id}`;
          if (!applied.has(id) && !declined.has(`${id}/${card.id}:${card.version}`))
            options.push({
              id,
              unit: card.id,
              source: field.id,
              controller: card.controller,
              kind: "battlefieldRecall",
              cost: replacement.cost,
            });
        }
      }
      for (const replacement of card.deathReplacements ?? [])
        if (!applied.has(replacement.id))
          options.push({
            id: replacement.id,
            unit: card.id,
            source: replacement.source.id,
            controller: replacement.controller,
            kind: replacement.kind ?? "recall",
            cost: replacement.cost,
          });
      for (const gear of attachedReplacements) {
        if (gear.attachedTo?.id !== card.id || gear.attachedTo.version !== card.version) continue;
        const id = `replacement:${card.id}:${card.version}:attachment:${gear.id}:${gear.version}`;
        if (!applied.has(id))
          options.push({
            id,
            unit: card.id,
            source: card.id,
            controller: card.controller,
            kind: "sacrificeEquipment",
            sacrifice: gear.id,
          });
      }
      for (const { source, replacement, textId } of nativeReplacements) {
        if (!nativeDeathReplacementApplies(state, card, source, replacement, textId)) continue;
        const id = `replacement:${source.id}:${source.version}${textId ? `/${textId}` : ""}`;
        if (applied.has(id) || declined.has(`${id}/${card.id}:${card.version}`)) continue;
        const usageId = `deathReplacement:${textId ?? "native"}`;
        options.push({
          id,
          unit: card.id,
          source: source.id,
          controller: source.controller,
          kind: replacement.type,
          usageId: replacement.type === "sacrificeUnitRecall" ? usageId : undefined,
          cost: replacement.type === "buffRecall" ? replacement.cost : undefined,
        });
      }
    }
    options = options.filter((option) => !completedSequences.has(option.id));
    if (sequence) {
      // One replacement applies in one uninterrupted sequence across simultaneous
      // events (373.2). It cannot resume after another replacement changes its scope.
      const continuing = options.filter((option) => option.id === sequence);
      if (continuing.length) options = continuing;
      else {
        completedSequences.add(sequence);
        sequence = undefined;
      }
    }
    if (!options.length) break;
    // Different controllers execute simultaneous replacements in turn order (373.1).
    const controller = options.some((option) => option.controller === state.turnPlayer)
      ? state.turnPlayer
      : other(state.turnPlayer);
    const controlled = options.filter((option) => option.controller === controller);
    // The affected object's controller chooses between effects acting on that object (372).
    const chooser = state.cards[controlled[0].unit].controller;
    const available = options.filter((option) => state.cards[option.unit].controller === chooser);
    const choice =
      available.length === 1
        ? available[0]
        : (() => {
            const selected = replacementDecision(state, {
              type: "deathReplacement",
              player: chooser,
              options: available,
            });
            return available.find(
              (option) => option.id === selected.replacement && option.unit === selected.unit,
            )!;
          })();
    const card = pending.get(choice.unit)!;
    if (choice.kind === "recall") {
      // A delayed "next time" opportunity is consumed even when its payment is declined.
      card.deathReplacements = card.deathReplacements?.filter(
        (replacement) => replacement.id !== choice.id,
      );
    }
    if (choice.cost) {
      const payment = replacementPayment(state, {
        type: "replacementPayment",
        player: choice.controller,
        unit: card.id,
        source: choice.source,
        cost: choice.cost,
        exhaust: choice.kind === "buffRecall" ? choice.source : undefined,
        spendBuff: choice.kind === "buffRecall" ? card.id : undefined,
      });
      if (!payment.pay) {
        declined.add(`${choice.id}/${card.id}:${card.version}`);
        continue;
      }
      if (choice.kind === "buffRecall") {
        const source = state.cards[choice.source];
        requireLegal(
          source &&
            ["board", "legend"].includes(source.zone) &&
            source.ready &&
            source.controller === choice.controller &&
            card.controller === choice.controller &&
            card.buff > 0,
          "The replacement's exhaust and buff costs are no longer payable",
        );
      }
      pay(
        state,
        choice.controller,
        choice.cost,
        state.cards[choice.source] && hasCardKind(definition(state.cards[choice.source]), "gear")
          ? "gear"
          : undefined,
        0,
        payment.power,
        [],
        payment.energyPayment,
      );
      if (choice.kind === "buffRecall") {
        exhaust(state, choice.controller, [state.cards[choice.source]]);
        spendBuffs(state, choice.controller, [card.id]);
      }
    }
    let sacrificeId = choice.sacrifice;
    if (choice.kind === "sacrificeUnitRecall") {
      const selected = replacementDecision(state, {
        type: "cards",
        reason: "deathSacrifice",
        player: choice.controller,
        options: board(state, choice.controller)
          .filter((unit) => hasCardKind(definition(unit), "unit"))
          .map((unit) => unit.id),
        min: 0,
        max: 1,
      });
      sacrificeId = selected.cards[0];
      if (!sacrificeId) {
        declined.add(`${choice.id}/${card.id}:${card.version}`);
        continue;
      }
      // Pay once before the nested kill; its replacement cannot reopen this use.
      (state.cards[choice.source].usedAbilities ??= []).push(choice.usageId!);
    }
    sequence = choice.id;
    pending.delete(card.id);
    event(state, {
      type: "deathReplaced",
      player: choice.controller,
      card: card.id,
      source: choice.source,
    });
    if (choice.kind === "banish") {
      relocate(state, card, "banished");
      recordBanish(state, card, choice.controller);
      continue;
    }
    const used = new Set(applied).add(choice.id);
    if (
      choice.kind === "sacrificeSelf" ||
      choice.kind === "sacrificeEquipment" ||
      choice.kind === "sacrificeUnitRecall"
    ) {
      const source = state.cards[choice.source];
      const sacrifice = state.cards[sacrificeId ?? choice.source];
      const attribution: KillAttribution = {
        player: choice.controller,
        sources: [sourceOf(source)],
        spell: false,
      };
      kill(state, [sacrifice], () => attribution, used);
    }
    if (card.zone === "board") {
      clearDamage(card);
      exhaust(state, choice.controller, [card]);
      if (card.location !== base(card.controller)) {
        setLocation(state, card, base(card.controller));
        event(state, {
          type: "recalled",
          card: card.id,
          player: choice.controller,
          location: card.location,
        });
      }
    }
  }
  cards = [...pending.values()].filter((card) => card.zone === "board");
  // Deathknell checks the board before the dying permanents depart (383.2.c.3).
  const deathknellBonuses = { p1: 0, p2: 0 };
  for (const observer of board(state))
    deathknellBonuses[observer.controller] += passiveCount(state, observer, "extraDeathknell");
  const localDeathknellBonuses = new Map(
    cards.map((card) => [
      card.id,
      board(state, card.controller)
        .filter((observer) => !observer.attachedTo && observer.location === card.location)
        .reduce(
          (sum, observer) =>
            sum +
            rulesTextInstances(state, observer).filter((text) => text.behavior.extraDeathknellHere)
              .length,
          0,
        ),
    ]),
  );
  const departure = {
    sources: new Map(cards.map((card) => [card.id, departureSource(state, card)])),
    batch: new Set<string>(),
  };
  const attributions = new Map(cards.map((card) => [card.id, attribute?.(card)]));
  const snapshots = cards.map((card) => structuredClone(card));
  // Equipment detaches on departure, but granted Deathknells see the pre-death text.
  const departingAbilities = new Map(
    cards.map((card) => [
      card.id,
      triggeredAbilities(state, card).filter(
        ({ trigger }) =>
          trigger.event !== "death" ||
          trigger.activeZone ||
          (trigger.scope ?? "self") !== "self" ||
          triggerConditionMet(state, trigger, card.controller, card, card.location, card),
      ),
    ]),
  );
  for (const card of cards) {
    const controller = card.controller;
    relocate(state, card, "trash", undefined, undefined, departure);
    const attribution = attributions.get(card.id);
    event(state, {
      type: "killed",
      card: card.id,
      player: controller,
      actor: attribution?.player,
      source: attribution?.sources[0]?.id,
      spell: attribution?.spell,
      ability: attribution?.ability,
    });
  }
  const deathBatch: DeathBatch = {
    sources: departure.sources,
    priorUnitDeaths: {
      p1: state.players.p1.unitsDiedThisTurn ?? 0,
      p2: state.players.p2.unitsDiedThisTurn ?? 0,
    },
    priorBeginningUnitDeaths: {
      p1: state.players.p1.unitsDiedInBeginningThisTurn ?? 0,
      p2: state.players.p2.unitsDiedInBeginningThisTurn ?? 0,
    },
    units: snapshots.filter((card) => definition(card).kind === "unit"),
  };
  const deathSeen = new Set<string>();
  for (const snapshot of snapshots) {
    if (hasCardKind(definition(snapshot), "unit") || hasCardKind(definition(snapshot), "gear")) {
      const p = state.players[snapshot.controller];
      p.unitsOrGearDiedThisTurn = (p.unitsOrGearDiedThisTurn ?? 0) + 1;
      if (hasCardKind(definition(snapshot), "gear"))
        p.gearDiedThisTurn = (p.gearDiedThisTurn ?? 0) + 1;
      if (definition(snapshot).token) p.tokensDiedThisTurn = (p.tokensDiedThisTurn ?? 0) + 1;
    }
    if (definition(snapshot).kind === "unit") {
      const p = state.players[snapshot.controller];
      p.unitsDiedThisTurn = (p.unitsDiedThisTurn ?? 0) + 1;
      if (conditionMet(state, "yourBeginning", snapshot.controller))
        p.unitsDiedInBeginningThisTurn = (p.unitsDiedInBeginningThisTurn ?? 0) + 1;
    }
  }
  for (const snapshot of snapshots) {
    emit(state, "death", snapshot.controller, snapshot, snapshot.location, {
      batchSeen: deathSeen,
      deathknellBonus:
        deathknellBonuses[snapshot.controller] + (localDeathknellBonuses.get(snapshot.id) ?? 0),
      deathBatch,
      departingAbilities: departingAbilities.get(snapshot.id),
    });
    const attribution = attributions.get(snapshot.id);
    if (attribution)
      emit(state, "kill", attribution.player, snapshot, snapshot.location, {
        batchSeen: new Set(),
        cause: attribution,
      });
  }
  return snapshots;
}
export function checkVictory(state: GameState): boolean {
  if (state.winner) return true;
  for (const player of ["p1", "p2"] as const) {
    if (
      state.players[player].points >= victoryScore(state) &&
      state.players[player].points > state.players[other(player)].points
    ) {
      state.winner = player;
      state.phase = "finished";
      state.prompt = undefined;
      event(state, { type: "won", player });
      return true;
    }
  }
  return false;
}
export function cleanup(
  state: GameState,
  damageSources?: DamageAttributions,
  combatHealing = false,
): CardInstance[] {
  refreshBoard(state);
  const killed: CardInstance[] = [];
  if (checkVictory(state)) return killed;
  const showdown = state.showdown;
  if (showdown?.combat) {
    const participants = units(state, undefined, showdown.location);
    showdown.combatRoles = Object.fromEntries(
      participants.map((card) => [
        `${card.id}:${card.version}`,
        card.controller === showdown.attacker ? "attack" : "defend",
      ]),
    );
    if (!showdown.playersDesignated) {
      showdown.playersDesignated = true;
      emit(state, "playerDefend", showdown.defender, undefined, showdown.location);
      const field = state.battlefields.find((field) => field.id === showdown.location)!;
      for (const trigger of getGameplayCard(field.cardId).behavior?.triggers ?? []) {
        if (trigger.event !== "combatStart") continue;
        const controller = field.controller ?? state.turnPlayer;
        if (!conditionMet(state, trigger.condition, controller, undefined, field.id)) continue;
        state.triggers.push({
          order: state.nextId,
          id: `trigger:${state.nextId++}`,
          controller,
          source: { id: field.id, cardId: field.cardId, location: field.id, version: 0 },
          ability: trigger,
        });
      }
      for (const [controller, role] of [
        [showdown.attacker, "attack"],
        [showdown.defender, "defend"],
      ] as const) {
        // "You" means the battlefield controller, not each unit gaining a designation (190.6, 383.4.f).
        if (field.controller !== controller) continue;
        for (const trigger of getGameplayCard(field.cardId).behavior?.triggers ?? []) {
          if (
            trigger.event !== role ||
            !conditionMet(state, trigger.condition, controller, undefined, field.id)
          )
            continue;
          state.triggers.push({
            order: state.nextId,
            id: `trigger:${state.nextId++}`,
            controller,
            source: { id: field.id, cardId: field.cardId, location: field.id, version: 0 },
            ability: trigger,
          });
        }
      }
    }
    const designations = (showdown.designated ??= { attack: [], defend: [] });
    for (const [player, role] of [
      [showdown.attacker, "attack"],
      [showdown.defender, "defend"],
    ] as const) {
      const designated = participants.filter(
        (card) =>
          card.controller === player && !designations[role].includes(`${card.id}:${card.version}`),
      );
      const subjects = designated.map((card) => ({ id: card.id, version: card.version }));
      const batchSeen = new Set<string>();
      for (const card of designated) designations[role].push(`${card.id}:${card.version}`);
      for (const card of designated)
        emit(state, role, player, card, showdown.location, { batchSeen, eventSubjects: subjects });
    }
  }
  // Removing a Might aura can make additional damaged units lethal.
  while (true) {
    const lethal = units(state).filter(
      (card) =>
        canBeKilled(state, card) && card.damage > 0 && card.damage >= lethalDamage(state, card),
    );
    if (!lethal.length) {
      if (combatHealing) for (const card of units(state)) clearDamage(card);
      break;
    }
    killed.push(...kill(state, lethal, (card) => damageSources?.[`${card.id}:${card.version}`]));
    // Core 468.1 inserts healing immediately after this lethal batch, before
    // another cleanup iteration can kill a survivor that lost a Might aura.
    if (combatHealing) for (const card of units(state)) clearDamage(card);
  }
  for (const field of state.battlefields) {
    if (
      field.controller &&
      !units(state, field.controller, field.id).length &&
      state.showdown?.location !== field.id &&
      !state.chain.length &&
      !state.triggers.length &&
      !state.pendingPlays?.length &&
      !state.resolution
    )
      field.controller = undefined;
    if (state.showdown?.location !== field.id) {
      if (field.contested && !units(state, field.contested, field.id).length)
        field.contested = undefined;
      if (!field.contested)
        field.contested = units(state, undefined, field.id).find(
          (card) => card.controller !== field.controller,
        )?.controller;
    }
  }
  // Core 323.6: ordinary gear/runes cannot remain at a battlefield. A corrective
  // recall preserves readiness, damage, and other statuses and is not movement.
  for (const card of board(state)) {
    const kind = definition(card).kind;
    if (
      !card.attachedTo &&
      card.location !== base(card.controller) &&
      ((kind === "gear" && keyword(state, card, "deploy") === 0) ||
        kind === "rune" ||
        card.location === base(other(card.controller)))
    ) {
      setLocation(state, card, base(card.controller));
      event(state, {
        type: "recalled",
        card: card.id,
        player: card.controller,
        location: card.location,
      });
    }
  }
  for (const card of Object.values(state.cards).filter((card) => card.zone === "hidden")) {
    if (
      !state.battlefields.some(
        (field) => field.id === card.location && field.controller === card.controller,
      )
    )
      relocate(state, card, "trash");
  }
  // A reduced facedown-zone maximum requires its controller to choose the excess (107.3.b.2).
  for (const field of state.battlefields) {
    if (!field.controller) continue;
    const hidden = Object.values(state.cards).filter(
      (card) =>
        card.zone === "hidden" &&
        card.location === field.id &&
        card.controller === field.controller,
    );
    const excess = hidden.length - hiddenCapacity(state, field.controller, field.id);
    if (excess <= 0) continue;
    const choice = replacementDecision(state, {
      type: "cards",
      reason: "hiddenOverflow",
      player: field.controller,
      options: hidden.map((card) => card.id),
      min: excess,
      max: excess,
    });
    for (const id of choice.cards) relocate(state, state.cards[id], "trash");
  }
  refreshBoard(state);
  return killed;
}
/** Direct transfers from the Main Deck share burnout; inspection selections do not (432.1). */
export function transferFromDeck(
  state: GameState,
  player: PlayerId,
  amount: number,
  destination: "hand" | "trash" | "banished",
  actor = player,
  completed?: (card: CardInstance) => void,
): CardInstance[] {
  const transferred: CardInstance[] = [];
  const p = state.players[player];
  for (let i = 0; i < amount && !state.winner; i++) {
    let burnouts = 0;
    while (!p.deck.length && !state.winner) {
      recycle(
        state,
        player,
        p.trash.map((id) => state.cards[id]),
      );
      // After the first consecutive burnout, points cannot be prevented (432.3.b).
      gainPoints(state, other(player), 1, burnouts > 0);
      event(state, { type: "burnout", player });
      // Repeated burnouts award an immediate win; normal victory checks wait for cleanup.
      if (++burnouts > 1 && checkVictory(state)) return transferred;
    }
    if (state.winner) return transferred;
    const id = p.deck[0];
    const card = state.cards[id];
    relocate(state, card, destination);
    transferred.push(card);
    if (destination === "hand") recordDraw(state, player);
    else if (destination === "banished") recordBanish(state, card, actor);
    else event(state, { type: "trashed", player, card: id, cardId: card.cardId });
    completed?.(card);
  }
  return transferred;
}
/** Burn is distinct from other deck-to-trash transfers (441). Each card is public
 * before its completed Burn event; pending triggers finalize after the parent work.
 */
export function burn(
  state: GameState,
  player: PlayerId,
  amount: number,
  source?: Source,
): CardInstance[] {
  requireLegal(Number.isInteger(amount) && amount >= 0, "Invalid Burn amount");
  const burned: CardInstance[] = [];
  transferFromDeck(state, player, amount, "trash", player, (card) => {
    burned.push(structuredClone(card));
    const p = state.players[player];
    p.burnedThisTurn = (p.burnedThisTurn ?? 0) + 1;
    event(state, {
      type: "burned",
      player,
      card: card.id,
      cardId: card.cardId,
      source: source?.id,
    });
    emit(state, "burn", player, card);
  });
  return burned;
}
/** XP is public and persists between turns (Core 728–733). */
export function gainXp(state: GameState, player: PlayerId, amount: number): void {
  requireLegal(Number.isInteger(amount) && amount >= 0, "Invalid XP gain");
  if (!amount) return;
  const p = state.players[player];
  p.xp = (p.xp ?? 0) + amount;
  p.xpGainedThisTurn = (p.xpGainedThisTurn ?? 0) + amount;
  event(state, { type: "xpGained", player, amount });
}
export function spendXp(state: GameState, player: PlayerId, amount: number): void {
  requireLegal(
    Number.isInteger(amount) && amount >= 0 && (state.players[player].xp ?? 0) >= amount,
    "Not enough XP",
  );
  if (!amount) return;
  state.players[player].xp = (state.players[player].xp ?? 0) - amount;
  event(state, { type: "xpSpent", player, amount });
}
/** Ordinary draws carry only a count. An explicitly revealed selection can identify its draw. */
function recordDraw(state: GameState, player: PlayerId, revealedSelection?: CardInstance): number {
  const p = state.players[player];
  p.cardsDrawnThisTurn = (p.cardsDrawnThisTurn ?? 0) + 1;
  event(state, {
    type: "draw",
    player,
    amount: 1,
    ...(revealedSelection ? { card: revealedSelection.id, cardId: revealedSelection.cardId } : {}),
  });
  const sequence = state.events.length;
  emit(state, "draw", player);
  return sequence;
}
/** "Draw X" completes as one action, including transfers after burnout (414.3–414.4). */
function recordDrawBatch(state: GameState, player: PlayerId, drawn: readonly CardInstance[]): void {
  if (!drawn.length) return;
  const ids = new Set(drawn.map((card) => card.id));
  const otherCards = state.players[player].hand.filter((id) => !ids.has(id)).length;
  emit(state, "drawBatch", player, undefined, undefined, {
    drawBatch: { count: drawn.length, otherCards },
  });
}
export function draw(state: GameState, player: PlayerId, amount: number): void {
  const drawn = transferFromDeck(state, player, amount, "hand");
  recordDrawBatch(state, player, drawn);
}
export function channel(
  state: GameState,
  player: PlayerId,
  amount: number,
  exhausted = false,
): number {
  const extra =
    amount > 0
      ? board(state, player).reduce(
          (total, source) =>
            total +
            (source.attachedTo
              ? 0
              : rulesTextInstances(state, source).reduce(
                  (sum, text) => sum + (text.behavior.additionalExhaustedChannel ?? 0),
                  0,
                )),
          0,
        )
      : 0;
  const count = channelRunes(
    state,
    player,
    exhausted ? 0 : amount,
    exhausted ? amount + extra : extra,
  );
  // Referenced channel results exclude replacement-added runes (Radiance FAQ, 2026-10-26).
  return Math.min(count, amount);
}

/** Move the specified runes after the original instruction's replacements have been accounted for. */
export function channelRunes(
  state: GameState,
  player: PlayerId,
  ready: number,
  exhausted: number,
): number {
  let count = 0;
  while (count < ready + exhausted && state.players[player].runeDeck.length) {
    const card = state.cards[state.players[player].runeDeck[0]];
    relocate(state, card, "board", base(player));
    card.ready = count < ready;
    count++;
    event(state, { type: "channel", player, card: card.id });
  }
  return count;
}
/** Point gains are distinct from scoring a battlefield (470.1). */
function gainPoints(
  state: GameState,
  player: PlayerId,
  amount: number,
  unpreventable = false,
  scoring = false,
  method?: "hold" | "conquer",
): number {
  if (
    amount > 0 &&
    !unpreventable &&
    board(state, other(player)).some(
      (card) =>
        !card.attachedTo &&
        definition(card).behavior?.passive === "forbidEnemyPointsAtBattlefield" &&
        state.battlefields.some((field) => field.id === card.location),
    )
  )
    return 0;
  if (
    scoring &&
    amount === 1 &&
    state.turnPlayer === player &&
    board(state).some((card) =>
      rulesTextInstances(state, card).some(
        (text) =>
          text.behavior.earlyTurnScoreDraw !== undefined &&
          state.players[player].turns <= text.behavior.earlyTurnScoreDraw,
      ),
    )
  ) {
    draw(state, player, 1);
    return 0;
  }
  if (amount > 0 && method === "conquer" && state.players[player].skipConquerPoints?.length) {
    const source = state.players[player].skipConquerPoints!.shift()!;
    event(state, { type: "skippedConquerPoint", player, source: source.id });
    return 0;
  }
  const before = state.players[player].points;
  state.players[player].points = Math.max(0, before + amount);
  const gained = state.players[player].points - before;
  if (gained > 0 && state.winOnNextPoint) {
    state.winner = player;
    state.phase = "finished";
    state.prompt = undefined;
    event(state, { type: "won", player });
  }
  return gained;
}
export function score(
  state: GameState,
  player: PlayerId,
  location: Location,
  method: "hold" | "conquer",
): void {
  const p = state.players[player];
  const field = state.battlefields.find((field) => field.id === location);
  if (
    field &&
    getGameplayCard(field.cardId).behavior?.passive === "thirdTurnScoring" &&
    p.turns < 3
  )
    return;
  if (p.scored.includes(location)) return;
  p.scored.push(location);
  if (method === "conquer") {
    (p.conqueredThisTurn ??= []).push(location);
    for (const unit of units(state, player, location)) unit.conqueredThisTurn = true;
  }
  if (
    battlefieldScoreAward(
      method,
      p.points,
      victoryScore(state),
      state.battlefields.every((field) => p.scored.includes(field.id)),
    ) === "draw"
  )
    draw(state, player, 1);
  else {
    const gained = gainPoints(state, player, 1, false, true, method);
    if (method === "hold") p.holdPointsThisTurn = (p.holdPointsThisTurn ?? 0) + gained;
  }
  event(state, { type: method, player, location });
  emit(state, method, player, undefined, location);
  cleanup(state);
}
export function pay(
  state: GameState,
  player: PlayerId,
  cost: Cost,
  purpose: "spell" | "gear" | undefined,
  deflect = 0,
  selected?: Power[],
  additionalPower: readonly (readonly Domain[])[] = [],
  energyPayment?: EnergyPayment,
  unitPlayOrActivation = false,
  unitOrGearPlay = false,
): void {
  const payment = payResources(
    state,
    player,
    cost,
    purpose,
    deflect,
    selected,
    additionalPower,
    energyPayment,
    unitPlayOrActivation,
    unitOrGearPlay,
    inShowdown(state),
  );
  if (payment.length) event(state, { type: "resourcesSpent", player, payment });
  refreshBoard(state);
}
export function bindTargets(
  state: GameState,
  ability: Ability,
  targets: string[][],
  player: PlayerId,
  source: Source,
  finalizedBonus?: number,
): TargetRef[][] {
  const specs = ability.targets ?? [];
  requireLegal(specs.length === targets.length, "Incorrect number of target groups");
  const bound = specs.map((spec, index) => {
    const ids = targets[index];
    requireLegal(
      ids.length >= targetMinimum(state, spec, player, source, targets) &&
        ids.length <= targetMaximum(state, spec, player, source, finalizedBonus, targets),
      "Incorrect target count",
    );
    requireLegal(new Set(ids).size === ids.length, "Duplicate targets in a target group");
    requireLegal(
      spec.differentFrom === undefined ||
        ids.every((id) => !targets[spec.differentFrom!]?.includes(id)),
      "Choose a different target",
    );
    return ids.map((id) => {
      if (spec.kind === "player") {
        requireLegal(candidates(state, spec, player, source).includes(id), "Choose a legal player");
        return { id, version: 0 };
      }
      if (spec.kind === "chain") {
        const link = state.chain.find((entry) => entry.id === id);
        requireLegal(
          link && chainTargetMatches(state, link, spec, player, source),
          `Illegal chain target: ${id}`,
        );
        // Chain IDs are unique and never recycled, like battlefield IDs they need no zone version.
        return { id, version: 0 };
      }
      if (spec.kind === "battlefield") {
        requireLegal(
          targetCandidates(state, spec, player, source).includes(id),
          "Choose a battlefield",
        );
        return { id, version: 0 };
      }
      const card = state.cards[id];
      requireLegal(
        card &&
          id !== (definitionFromSource(source).kind === "spell" ? source.id : "") &&
          canBeTargeted(state, card, player) &&
          matches(state, card, spec, player, source),
        `Illegal target: ${id}`,
      );
      return { id, version: card.version };
    });
  });
  for (const [index, refs] of bound.entries()) {
    const spec = specs[index];
    if (spec.kind === "chain" && spec.choosesTarget !== undefined) {
      requireLegal(
        refs.every((ref) => {
          const item = state.chain.find((item) => item.id === ref.id);
          return (
            item &&
            chainTargetMatches(state, item, spec, player, source, { ability, targets: bound })
          );
        }),
        "The chain item must choose the linked target",
      );
    }
    if (
      specs[index].lessMightThanTarget === undefined &&
      specs[index].attachedToTarget === undefined &&
      specs[index].atTargetLocation === undefined &&
      specs[index].differentLocationFrom === undefined &&
      specs[index].atBattlefieldTarget === undefined
    )
      continue;
    requireLegal(
      refs.every((ref) =>
        targetMatches(state, state.cards[ref.id], ability, index, bound, player, source),
      ),
      "Targets do not satisfy their linked restrictions",
    );
  }
  requireLegal(
    targetGroupsLegal(state, ability, targets),
    "Targets do not satisfy their collective restrictions",
  );
  return bound;
}
function definitionFromSource(source: Source) {
  return getGameplayCard(source.cardId);
}
export function deflectCost(state: GameState, player: PlayerId, targets: TargetRef[][]): number {
  const chosen = targets.flat().map((ref) => state.cards[ref.id]);
  // Vendetta FAQ: choosing any unit here suppresses Deflect for the entire
  // spell or ability, including its other chosen objects at remote locations.
  if (
    chosen.some((card) => {
      if (!card || card.zone !== "board" || !hasCardKind(definition(card), "unit")) return false;
      const field = state.battlefields.find((field) => field.id === card.location);
      return field && getGameplayCard(field.cardId).behavior?.passive === "ignoreDeflectHere";
    })
  )
    return 0;
  return chosen.reduce(
    (sum, card) =>
      sum +
      (card?.zone === "board" && card.controller !== player ? keyword(state, card, "deflect") : 0),
    0,
  );
}
function targetedPlayer(state: GameState, item: ChainItem, target: number): PlayerId | undefined {
  if (item.ability.targets?.[target]?.kind !== "player") return;
  const id = currentTargets(state, item)[target]?.[0]?.id;
  return id === "p1" || id === "p2" ? id : undefined;
}
function targetedBattlefield(
  state: GameState,
  item: ChainItem,
  target: number,
): Location | undefined {
  if (item.ability.targets?.[target]?.kind !== "battlefield") return undefined;
  const id = currentTargets(state, item)[target]?.[0]?.id;
  return state.battlefields.find((field) => field.id === id)?.id;
}
function recipients(state: GameState, item: ChainItem, recipient: Recipient): CardInstance[] {
  if (recipient === "spell") {
    const card = item.spell && state.cards[item.spell];
    return card && card.zone === "chain" && card.version === item.source.version ? [card] : [];
  }
  if (recipient === "grantingEquipment") {
    const ref = item.source.linkSource;
    const card = ref && state.cards[ref.id];
    return card?.zone === "board" && card.version === ref?.version ? [card] : [];
  }
  if (recipient === "linked") {
    return (item.source.linkedCards ?? []).flatMap((ref) => {
      const card = state.cards[ref.id];
      return card?.zone === "board" && card.version === ref.version ? [card] : [];
    });
  }
  if (recipient === "subject") {
    const ref = item.subject;
    const card = ref && state.cards[ref.id];
    return card?.zone === "board" && card.version === ref?.version ? [card] : [];
  }
  if (recipient === "self") {
    const card = state.cards[item.source.id];
    return card &&
      (card.zone === "board" || card.zone === "legend") &&
      card.version === item.source.version
      ? [card]
      : [];
  }
  if ("paidCard" in recipient) {
    return (item.paidCards?.[recipient.paidCard] ?? []).flatMap((ref) => {
      const card = state.cards[ref.id];
      return card?.version === ref.version ? [card] : [];
    });
  }
  if ("selected" in recipient) {
    return (state.resolution?.selections?.[recipient.selected] ?? []).flatMap((ref) => {
      const card = state.cards[ref.id];
      return card && card.version === ref.version ? [card] : [];
    });
  }
  if ("banishedWith" in recipient) {
    const source = item.source.linkSource ?? item.source;
    return (state.linkedBanishments ?? [])
      .filter(
        (link) =>
          link.key === recipient.banishedWith &&
          link.source.id === source.id &&
          link.source.version === source.version,
      )
      .flatMap((link) => link.cards)
      .flatMap((ref) => {
        const card = state.cards[ref.id];
        return card?.zone === "banished" && card.version === ref.version ? [card] : [];
      });
  }
  if ("playedSpell" in recipient) {
    const ref = item.source.eventSubjectAfterEvent,
      card = ref && state.cards[ref.id];
    return card && card.zone === ref.zone && card.version === ref.version ? [card] : [];
  }
  if ("subjectIn" in recipient) {
    const ref = item.source.eventSubjectAfterEvent,
      card = ref && state.cards[ref.id];
    return card?.zone === recipient.subjectIn && card.version === ref?.version ? [card] : [];
  }
  if ("selfIn" in recipient) {
    const card = state.cards[item.source.id];
    const version =
      item.source.afterEvent?.zone === recipient.selfIn
        ? item.source.afterEvent.version
        : item.source.version;
    return card?.zone === recipient.selfIn &&
      card.version === version &&
      (!recipient.owned || card.owner === item.controller)
      ? [card]
      : [];
  }
  if ("all" in recipient) {
    const excluded = [
      ...(recipient.exceptTarget === undefined ? [] : (item.targets[recipient.exceptTarget] ?? [])),
      ...(recipient.exceptSelected ?? []).flatMap(
        (key) => state.resolution?.selections?.[key] ?? [],
      ),
    ];
    return candidates(state, recipient.all, item.controller, item.source)
      .map((id) => state.cards[id])
      .filter(
        (card) => !excluded.some((ref) => ref.id === card.id && ref.version === card.version),
      );
  }
  if ("atBattlefield" in recipient) {
    const location = targetedBattlefield(state, item, recipient.atBattlefield);
    const comparison =
      recipient.lessMightThanTarget === undefined
        ? undefined
        : recipients(state, item, { target: recipient.lessMightThanTarget })[0];
    if (recipient.lessMightThanTarget !== undefined && !comparison) return [];
    return location
      ? units(
          state,
          recipient.relation === "any"
            ? undefined
            : recipient.relation === "friendly"
              ? item.controller
              : other(item.controller),
          location,
        ).filter(
          (card) =>
            (!comparison || might(state, card) < might(state, comparison)) &&
            !(
              recipient.exceptTarget !== undefined &&
              (item.targets[recipient.exceptTarget] ?? []).some(
                (ref) => ref.id === card.id && ref.version === card.version,
              )
            ),
        )
      : [];
  }
  if ("targets" in recipient) {
    const cards = recipient.targets.flatMap((target) => recipients(state, item, { target }));
    return [...new Map(cards.map((card) => [card.id, card])).values()];
  }
  const spec = item.ability.targets?.[recipient.target];
  if (!spec) return [];
  return (item.targets[recipient.target] ?? []).flatMap((ref) => {
    const card = state.cards[ref.id];
    return card &&
      card.version === ref.version &&
      targetMatches(
        state,
        card,
        item.ability,
        recipient.target,
        item.targets,
        item.controller,
        item.source,
      )
      ? [card]
      : [];
  });
}
export function rememberCards(
  state: GameState,
  resolution: Resolution,
  key: string,
  cards: CardInstance[],
): void {
  (resolution.remembered ??= {})[key] = cards.map((card) => ({
    owner: card.owner,
    controller: card.controller,
    might: might(state, card),
    energy: definition(card).cost.energy,
    domains: [...definition(card).domains],
    kind: definition(card).kind,
    kinds: definition(card).kinds,
    tags: [...tags(state, card)],
    location: card.location,
  }));
}
function amountValue(state: GameState, resolution: Resolution, amount: Amount): number | undefined {
  if (typeof amount === "number") return amount;
  if ("priorReplayDamage" in amount) {
    const spell = resolution.item.spell && state.cards[resolution.item.spell];
    return resolution.item.spellReplay && spell && spell.spellDamageHistory?.turn === state.turn
      ? spell.spellDamageHistory.count
      : 0;
  }
  if ("burnedThisTurn" in amount)
    return state.players[resolution.item.controller].burnedThisTurn ?? 0;
  if ("shownOff" in amount)
    return resolution.item.source.shownOff?.[amount.shownOff.instance]?.[
      amount.shownOff.object ?? 0
    ]?.[amount.shownOff.stat];
  if ("shownOffMight" in amount) return resolution.item.source.shownOff?.[0]?.[0]?.might;
  if ("shownOffPower" in amount) return resolution.item.source.shownOff?.[0]?.[0]?.power;
  if ("eventSubjectEnergy" in amount) return resolution.item.eventSubjectEnergy;
  if ("distinctTags" in amount) {
    const present = new Set(
      candidates(
        state,
        amount.distinctTags.among,
        resolution.item.controller,
        resolution.item.source,
      ).flatMap((id) => tags(state, state.cards[id])),
    );
    return new Set(amount.distinctTags.tags.filter((tag) => present.has(tag))).size;
  }
  if ("excessCombatDamage" in amount)
    return state.showdown?.excessDamage?.[resolution.item.controller];
  if ("controlledBattlefields" in amount)
    return state.battlefields.filter(
      (field) =>
        field.controller === resolution.item.controller &&
        (!amount.controlledBattlefields.otherThanHere ||
          field.id !== sourceLocation(state, resolution.item.source)),
    ).length;
  if ("additionalCost" in amount)
    return resolution.item.additionalCostPaid
      ? amount.additionalCost.paid
      : amount.additionalCost.unpaid;
  if ("sameNameInTrash" in amount)
    return state.players[resolution.item.controller].trash.filter(
      (id) =>
        definition(state.cards[id]).name === getGameplayCard(resolution.item.source.cardId).name,
    ).length;
  if ("paid" in amount) return resolution.payments?.[amount.paid];
  if ("paidCardEnergy" in amount)
    return (
      resolution.item.paidCardEnergy?.[amount.paidCardEnergy] ??
      resolution.item.source.paidCardEnergy?.[amount.paidCardEnergy]
    );
  if ("paidMight" in amount) return resolution.item.paidMight?.[amount.paidMight];
  if ("rememberedCount" in amount)
    return resolution.remembered?.[amount.rememberedCount]?.length ?? 0;
  if ("selectedCount" in amount) {
    const count = resolution.selections?.[amount.selectedCount.key]?.length ?? 0;
    return Math.min(count, amount.selectedCount.maximum ?? count);
  }
  if ("sum" in amount) {
    let total = 0;
    for (const part of amount.sum) {
      const value = amountValue(state, resolution, part);
      if (value === undefined) return undefined;
      total += value;
    }
    return total;
  }
  if ("inspectedCount" in amount) {
    const { key, keyword: name } = amount.inspectedCount;
    return (resolution.inspected?.[key] ?? []).filter(
      (cardId) => !name || (getGameplayCard(cardId).behavior?.keywords?.[name] ?? 0) > 0,
    ).length;
  }
  if ("keyword" in amount) {
    if (amount.of === "self" && resolution.item.source.lastKnown)
      return resolution.item.source.lastKnown.keywords[amount.keyword] ?? 0;
    const card = recipients(state, resolution.item, amount.of)[0];
    return card ? keyword(state, card, amount.keyword) : undefined;
  }
  if ("markedDamage" in amount) {
    const card = recipients(state, resolution.item, amount.markedDamage)[0];
    return card?.zone === "board" ? card.damage : undefined;
  }
  if ("might" in amount) {
    if (amount.might === "self" && resolution.item.source.lastKnown)
      return resolution.item.source.lastKnown.might;
    const card = recipients(state, resolution.item, amount.might)[0];
    return card ? might(state, card) : undefined;
  }
  if ("energy" in amount) {
    if (amount.energy === "self" && resolution.item.source.lastKnown)
      return resolution.item.source.lastKnown.energy;
    const card = recipients(state, resolution.item, amount.energy)[0];
    return card ? definition(card).cost.energy : undefined;
  }
  if ("count" in amount) {
    const at =
      amount.at === "self" && resolution.item.source.lastKnown
        ? resolution.item.source.location
        : amount.at
          ? recipients(state, resolution.item, amount.at)[0]?.location
          : undefined;
    if (amount.at && !at) return undefined;
    return (
      candidates(state, amount.count, resolution.item.controller, resolution.item.source).filter(
        (id) => !at || state.cards[id].location === at,
      ).length * (amount.multiplier ?? 1)
    );
  }
  return resolution.remembered?.[amount.remembered]?.[0]?.[amount.stat];
}
export function bindDestinations(
  state: GameState,
  item: ChainItem,
  choices: Location[] = [],
): Location[] {
  const moves = movementEffects(item.ability.effects);
  const count = destinationCount(item.ability.effects);
  requireLegal(choices.length === count, "Choose each movement destination while finalizing");
  for (const effect of moves) {
    const cards = recipients(state, item, effect.to);
    requireLegal(
      cards.every((card) =>
        moveDestinations(state, card, effect.restriction, "choice").includes(
          choices[effect.choice],
        ),
      ),
      "Illegal movement destination",
    );
  }
  return [...choices];
}
/** Complete one movement instruction before checking its post-event triggers. */
function moveGroup(
  state: GameState,
  moves: { card: CardInstance; destination: Location; restriction?: MovementRestriction }[],
  actor: PlayerId,
  basePlayer?: PlayerId,
  paid = false,
  paidDestinations: Location[] = [],
  recordChoice?: number,
): void {
  const moving = moves
    .filter(({ card, destination }) => card.zone === "board" && card.location !== destination)
    .map(({ card, destination, restriction }) => {
      requireLegal(card.location, "A moving permanent must have an origin");
      return {
        card,
        origin: card.location,
        destination,
        skipped: false,
        valid: moveDestinations(state, card, restriction, "resolution", basePlayer, actor).includes(
          destination,
        ),
      };
    });
  for (const move of moving)
    if (move.valid && !move.skipped && move.card.skipMoves?.length) {
      const source = move.card.skipMoves.shift()!;
      move.skipped = true;
      event(state, {
        type: "skippedMove",
        card: move.card.id,
        player: move.card.controller,
        source: source.id,
      });
    }
  const taxedDestination = [
    ...new Set(
      moving
        .filter((move) => move.valid && !move.skipped && hasCardKind(definition(move.card), "unit"))
        .map((move) => move.destination),
    ),
  ].find(
    (destination) =>
      !paidDestinations.includes(destination) &&
      (() => {
        const cost = movementCost(
          state,
          actor,
          moving.filter((move) => move.valid && !move.skipped && move.destination === destination),
        );
        return cost.energy > 0 || cost.power > 0;
      })(),
  );
  if (!paid && taxedDestination) {
    requireLegal(state.resolution, "Resolving movement payments require a resolution");
    state.prompt = {
      type: "effectPayment",
      player: actor,
      cost: movementCost(
        state,
        actor,
        moving.filter(
          (move) => move.valid && !move.skipped && move.destination === taxedDestination,
        ),
      ),
      effects: [],
      otherwise: [],
      movement: {
        actor,
        basePlayer,
        destination: taxedDestination,
        paidDestinations,
        recordChoice,
        moves: moving
          .filter((move) => !move.skipped)
          .map(({ card, ...move }) => ({
            ...move,
            card: { id: card.id, version: card.version },
          })),
      },
    };
    return;
  }
  for (const { card, origin, destination, valid, skipped } of moving) {
    if (skipped) continue;
    if (!valid) {
      if (card.attachedTo) continue;
      // Prohibited movement to an otherwise valid location is negated (358.3.a's
      // Flash / Vilemaw's Lair example). It is not an invalid-location recall.
      if (
        destination === base(basePlayer ?? card.controller) ||
        state.battlefields.some((field) => field.id === destination)
      )
        continue;
      // Forced moves with an invalid destination instead recall (Core 449.2.c, 458).
      setLocation(state, card, base(card.controller));
      event(state, {
        type: "recalled",
        card: card.id,
        player: card.controller,
        actor,
        location: card.location,
      });
      continue;
    }
    if (recordChoice !== undefined && state.resolution)
      ((state.resolution.movements ??= {})[recordChoice] ??= []).push({
        subject: { id: card.id, version: card.version },
        origin,
        destination,
      });
    setLocation(state, card, destination);
    card.movesThisTurn = (card.movesThisTurn ?? 0) + 1;
    const field = state.battlefields.find((field) => field.id === destination);
    if (
      hasCardKind(definition(card), "unit") &&
      field &&
      !field.contested &&
      field.controller !== card.controller
    )
      field.contested = card.controller;
    event(state, {
      type: "moved",
      actor,
      card: card.id,
      player: card.controller,
      origin,
      location: destination,
    });
  }
  const seen = new Set<string>();
  for (const { card, origin, destination } of moving.filter((move) => move.valid && !move.skipped))
    emit(state, "move", card.controller, card, destination, {
      batchSeen: seen,
      movement: {
        actor,
        origin,
        destination,
      },
    });
}
export function completeMovementPayment(
  state: GameState,
  payment: MovementPayment,
  paid: boolean,
): void {
  moveGroup(
    state,
    payment.moves.flatMap((move) => {
      const card = state.cards[move.card.id];
      return card?.version === move.card.version &&
        (paid || move.destination !== payment.destination)
        ? [{ ...move, card }]
        : [];
    }),
    payment.actor,
    payment.basePlayer,
    false,
    [...payment.paidDestinations, payment.destination],
    payment.recordChoice,
  );
}
export function moveUnits(
  state: GameState,
  cards: CardInstance[],
  destination: Location,
  actor: PlayerId,
  restriction?: MovementRestriction,
  basePlayer?: PlayerId,
  paid = false,
  recordChoice?: number,
): void {
  moveGroup(
    state,
    cards.map((card) => ({ card, destination, restriction })),
    actor,
    basePlayer,
    paid,
    [],
    recordChoice,
  );
}
export function emitDamage(state: GameState, cards: CardInstance[]): void {
  const seen = new Set<string>();
  for (const card of cards)
    emit(state, "damage", card.controller, card, card.location, { batchSeen: seen });
}
function itemAttribution(item: ChainItem, player = item.controller): KillAttribution {
  return {
    player,
    controller: item.controller,
    ability: item.isAbility ? item.id : undefined,
    sources: [item.source],
    spell: getGameplayCard(item.source.cardId).kind === "spell",
  };
}
/** Apply each replacement once per event, including during combat assignment (467.2.c.5). */
export function replaceDamage(
  state: GameState,
  card: CardInstance,
  amount: number,
  effectDamage: boolean,
  damagePlayer: PlayerId,
  assignment?: { lethal: number; last: boolean },
): { input: number; damage: number; excess: number } {
  if (amount <= 0 || damageImmune(state, card)) return { input: amount, damage: 0, excess: 0 };
  type Replacement = DamagePreventionOption & { remaining?: number };
  let options: Replacement[] = [
    ...(card.nextDamagePreventions ?? []).map((entry) => ({
      ...entry,
      kind: "nextDamage" as const,
    })),
    ...(card.damageDoublings ?? []).map((entry) => ({ ...entry, kind: "double" as const })),
  ];
  if (effectDamage && state.preventEffectDamage)
    options.push({ id: "preventEffectDamage", kind: "effectDamage" });
  if (
    effectDamage &&
    damagePlayer !== card.controller &&
    rulesTextInstances(state, card).some(
      (text) =>
        text.behavior.enemyEffectDamagePrevention !== undefined &&
        conditionMet(
          state,
          text.behavior.enemyEffectDamagePrevention,
          card.controller,
          card,
          card.location,
        ),
    )
  )
    options.push({
      id: "enemyEffectDamagePrevention",
      kind: "effectDamage",
      source: sourceOf(card),
    });

  const modified = (input: number, option: Replacement): number =>
    option.kind === "double"
      ? input * 2
      : option.kind === "nextDamage" && option.remaining !== undefined
        ? Math.max(0, input - option.remaining)
        : 0;
  const sequence: Replacement[] = [];
  let preview = amount;
  while (preview > 0 && options.length) {
    const selected =
      options.length === 1
        ? options[0]
        : (() => {
            const decision = replacementDecision(state, {
              type: "damageReplacement",
              player: card.controller,
              unit: card.id,
              amount: preview,
              options,
            });
            return options.find((option) => option.id === decision.replacement)!;
          })();
    sequence.push(selected);
    preview = modified(preview, selected);
    options = options.filter((option) => option.id !== selected.id);
  }
  const evaluate = (input: number) => sequence.reduce(modified, input);
  let input = amount,
    excess = 0;
  if (assignment && preview >= assignment.lethal) {
    let low = 1,
      high = amount;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (evaluate(mid) >= assignment.lethal) high = mid;
      else low = mid + 1;
    }
    // Excess is the assigned damage beyond the lethal threshold, including doubling.
    if (assignment.last) excess = preview - assignment.lethal;
    else input = low;
  }
  let damage = input;
  for (const option of sequence) {
    if (damage <= 0) break;
    const before = damage;
    damage = modified(damage, option);
    if (option.kind === "double") {
      event(state, {
        type: "damageDoubled",
        card: card.id,
        amount: damage,
        source: option.source?.id,
      });
      continue;
    }
    if (option.kind === "nextDamage") {
      const entry = card.nextDamagePreventions?.find((entry) => entry.id === option.id);
      if (entry?.remaining !== undefined) entry.remaining -= before - damage;
      if (entry?.remaining === undefined || entry.remaining <= 0)
        card.nextDamagePreventions = card.nextDamagePreventions?.filter(
          (entry) => entry.id !== option.id,
        );
    }
    event(state, {
      type: "damagePrevented",
      card: card.id,
      player: card.controller,
      amount: before - damage,
      source: option.source?.id,
    });
  }
  return { input, damage, excess };
}
export function preventDamage(
  state: GameState,
  card: CardInstance,
  amount: number,
  effectDamage: boolean,
  damagePlayer: PlayerId,
): number {
  return replaceDamage(state, card, amount, effectDamage, damagePlayer).damage;
}

function dealDamage(
  state: GameState,
  player: PlayerId,
  cards: CardInstance[],
  amount: number,
  unitSource?: CardInstance,
  spellBonus = 0,
  resolution?: Resolution,
  bonusesApplied = false,
  damageBatch = state.events.length + 1,
): CardInstance[] {
  if (amount <= 0) return [];
  const damaged: CardInstance[] = [];
  for (const card of cards) {
    if (damageImmune(state, card)) continue;
    const bonus =
      unitSource || bonusesApplied
        ? 0
        : effectDamageBonus(state, player, card.location, spellBonus, resolution?.item.source);
    const dealt = preventDamage(state, card, amount + bonus, !unitSource, player);
    if (!dealt) continue;
    markDamage(card, dealt, unitSource?.controller ?? player);
    damaged.push(card);
    if (resolution)
      (resolution.damageSources ??= {})[`${card.id}:${card.version}`] = unitSource
        ? { player: unitSource.controller, sources: [sourceOf(unitSource)], spell: false }
        : itemAttribution(resolution.item);
    event(state, {
      type: "damage",
      damageBatch,
      card: card.id,
      amount: dealt,
      source: unitSource?.id,
    });
  }
  if (damaged.length && !unitSource && resolution?.item.spell) {
    const spell = state.cards[resolution.item.spell];
    const prior = spell.spellDamageHistory;
    spell.spellDamageHistory = {
      turn: state.turn,
      count: (prior?.turn === state.turn ? prior.count : 0) + 1,
    };
  }
  return damaged;
}
/** Resolve one simultaneous split after the controller allocates its damage (355.14). */
export function finishSplitDamage(state: GameState, allocations: Record<string, number>): void {
  const prompt = state.prompt;
  const resolution = state.resolution;
  requireLegal(prompt?.type === "splitDamage" && resolution, "No split damage is resolving");
  const entries = Object.entries(allocations);
  requireLegal(
    entries.every(
      ([id, amount]) => prompt.targets.includes(id) && Number.isInteger(amount) && amount >= 0,
    ) &&
      entries.reduce((sum, [, amount]) => sum + amount, 0) === prompt.amount &&
      entries.filter(([, amount]) => amount > 0).length ===
        Math.min(prompt.amount, prompt.targets.length),
    "Assign all split damage, at least one to each remaining target",
  );
  const source = prompt.source && state.cards[prompt.source.id];
  requireLegal(
    !prompt.source || (source?.zone === "board" && source.version === prompt.source.version),
    "Split damage source is no longer available",
  );
  const damageBatch = state.events.length + 1;
  const damaged = entries.flatMap(([id, amount]) =>
    dealDamage(
      state,
      resolution.item.controller,
      [state.cards[id]],
      amount,
      source,
      0,
      resolution,
      true,
      damageBatch,
    ),
  );
  emitDamage(state, damaged);
  state.prompt = undefined;
}
/** Replacements happen before token finalization, preserving its intended destination. */
export function replaceUnitTokens(
  state: GameState,
  player: PlayerId,
  cardId: string,
  location: Location | undefined,
  applied: ReadonlySet<string> = new Set(),
): string[] {
  const token = getGameplayCard(cardId);
  if (!token.token || token.kind !== "unit") return [cardId];
  const replacements = board(state, player).flatMap((source) =>
    source.attachedTo
      ? []
      : rulesTextInstances(state, source).flatMap<{
          id: string;
          choiceId: string;
          source: CardInstance;
          cardId: string;
          usageId?: string;
        }>((text) => {
          const id = `${source.id}${text.id ? `/${text.id}` : ""}`;
          const choiceId = text.grantedBy?.id ?? source.id;
          if (applied.has(id)) return [];
          const replacement = text.behavior.unitTokenReplacement;
          const copy = text.behavior.unitTokenCopy;
          const usageId = `unitTokenCopy:${text.id ?? "native"}`;
          if (
            copy &&
            !source.usedAbilities?.includes(usageId) &&
            conditionMet(state, copy.condition, player, source)
          )
            return [{ id, choiceId, source, cardId, usageId }];
          return replacement &&
            replacement.cardId !== cardId &&
            conditionMet(state, replacement.condition, player, source) &&
            (!location ||
              unitPlayAllowed(state, player, getGameplayCard(replacement.cardId), location))
            ? [{ id, choiceId, source, cardId: replacement.cardId, usageId: undefined }]
            : [];
        }),
  );
  if (!replacements.length) return [cardId];
  const choice = replacementDecision(state, {
    type: "cards",
    reason: "tokenReplacement",
    player,
    options: replacements.map((option) => option.choiceId),
    min: 0,
    max: 1,
    tokenCardId: cardId,
    location,
  });
  const replacement = replacements.find((option) => option.choiceId === choice.cards[0]);
  if (!replacement) return [cardId];
  if (replacement.usageId) (replacement.source.usedAbilities ??= []).push(replacement.usageId);
  event(state, {
    type: "tokenReplaced",
    player,
    source: replacement.source.id,
    cardId: replacement.cardId,
    amount: replacement.usageId ? 2 : 1,
    location,
  });
  // Nested copies inherit prior replacements, while other abilities can replace each new event.
  const used = new Set(applied).add(replacement.id);
  return Array.from({ length: replacement.usageId ? 2 : 1 }).flatMap(() =>
    replaceUnitTokens(state, player, replacement.cardId, location, used),
  );
}

function addMightCounters(state: GameState, card: CardInstance, amount: number) {
  if (!amount) return;
  card.mightCounters = (card.mightCounters ?? 0) + amount;
  event(state, { type: "mightCounter", card: card.id, amount, player: card.controller });
}

function entryCounters(state: GameState, card: CardInstance) {
  const count = definition(card).behavior?.countersPerGearDeathOnEntry;
  if (count)
    addMightCounters(state, card, count * (state.players[card.controller].gearDiedThisTurn ?? 0));
}

export function resolveEffects(state: GameState): void {
  const resolution = state.resolution;
  if (!resolution) return;
  const { item } = resolution;
  const p = state.players[item.controller];
  if (resolution.inspection && !resumeInspection(state)) return;
  if (!resolution.targetGroupsChecked && item.ability.targetGroups?.length) {
    item.targets = currentTargets(state, item);
    const targets = item.targets.map((group) => group.map((ref) => ref.id));
    if (!targetGroupsLegal(state, item.ability, targets)) {
      state.prompt = { type: "targetSubset", player: item.controller, targets };
      return;
    }
    resolution.targetGroupsChecked = true;
  }
  while (resolution.remaining.length && !state.winner) {
    refreshBoard(state);
    // A resolving spell that leaves the chain stops executing, including later Repeat copies (359.3.e.15).
    if (
      item.spell &&
      (state.cards[item.spell].zone !== "chain" ||
        state.cards[item.spell].version !== item.source.version)
    ) {
      resolution.remaining = [];
      break;
    }
    const effect = resolution.remaining.shift()!;
    if ("duration" in effect && effect.duration === "combat" && !state.showdown?.combat) continue;
    const selector = "player" in effect ? effect.player : undefined;
    const affectedPlayer =
      typeof selector === "object"
        ? "remembered" in selector
          ? resolution.remembered?.[selector.remembered]?.[0]?.[selector.who]
          : "target" in selector
            ? targetedPlayer(state, item, selector.target)
            : recipients(state, item, { target: selector.controllerOf })[0]?.controller
        : selector === "turnPlayer"
          ? state.turnPlayer
          : selector === "nextTurnPlayer"
            ? other(state.turnPlayer)
            : selector === "eventPlayer"
              ? item.eventPlayer
              : selector === "opponent"
                ? other(item.controller)
                : item.controller;
    if (!affectedPlayer) continue;
    const cards = "to" in effect && effect.to ? recipients(state, item, effect.to) : [];
    switch (effect.type) {
      case "heal":
        for (const card of cards.filter(
          (card) => definition(card).kind === "unit" && card.damage > 0,
        )) {
          const amount = card.damage;
          clearDamage(card);
          event(state, {
            type: "healed",
            card: card.id,
            source: item.source.id,
            player: item.controller,
            amount,
          });
        }
        break;
      case "payCost":
        if (effect.cost.energy === 0 && effect.cost.power === 0 && !effect.xpCost) {
          resolution.remaining.unshift(...effect.effects);
          break;
        }
        state.prompt = {
          type: "effectPayment",
          player: affectedPlayer,
          cost: effect.cost,
          xpCost: effect.xpCost,
          effects: effect.effects,
          otherwise: effect.otherwise ?? [],
        };
        return;
      case "lookAtHidden": {
        const permissions = (state.players[item.controller].visibleHiddenOf ??= []);
        if (!permissions.includes(affectedPlayer)) permissions.push(affectedPlayer);
        break;
      }
      case "revealHand":
        for (const id of state.players[affectedPlayer].hand) reveal(state, state.cards[id]);
        break;
      case "payPower":
      case "payEnergy":
        state.prompt = { type: effect.type, player: item.controller, key: effect.key };
        return;
      case "additionalTurn":
        // Every new turn is inserted immediately after the current turn (738).
        (state.additionalTurns ??= []).unshift(affectedPlayer);
        event(state, { type: "additionalTurn", player: affectedPlayer, source: item.source.id });
        break;
      case "banish":
        for (const card of cards) {
          // Banish moves an object from another zone (428.1); it cannot re-banish one.
          if (["banished", "removed"].includes(card.zone)) continue;
          relocate(state, card, "banished");
          recordBanish(state, card, item.controller, item.source.id);
          if (effect.link && card.zone === "banished") {
            const source = item.source.linkSource ?? item.source;
            const links = (state.linkedBanishments ??= []);
            let link = links.find(
              (entry) =>
                entry.key === effect.link &&
                entry.source.id === source.id &&
                entry.source.version === source.version,
            );
            if (!link) {
              link = {
                source: { id: source.id, version: source.version },
                key: effect.link,
                cards: [],
              };
              links.push(link);
            }
            link.cards.push({ id: card.id, version: card.version });
          }
        }
        break;
      case "selectCards": {
        const from = effect.from;
        const inspected =
          "board" in from
            ? candidates(state, from.board, affectedPlayer, item.source).filter((id) => {
                if (effect.moveChoice === undefined && !effect.moveToLocationOf) return true;
                const card = state.cards[id],
                  destination = effect.moveToLocationOf
                    ? recipients(state, item, effect.moveToLocationOf)[0]?.location
                    : effect.moveChoice === undefined
                      ? undefined
                      : item.destinations?.[effect.moveChoice];
                return (
                  destination !== undefined &&
                  moveDestinations(
                    state,
                    card,
                    undefined,
                    "resolution",
                    card.controller,
                    affectedPlayer,
                  ).includes(destination)
                );
              })
            : [
                ...state.players[
                  from.hand === "opponent" ? other(item.controller) : item.controller
                ].hand,
                ...(from.includeChampion
                  ? Object.values(state.cards)
                      .filter(
                        (card) =>
                          card.zone === "champion" &&
                          card.owner ===
                            (from.hand === "opponent" ? other(item.controller) : item.controller),
                      )
                      .map((card) => card.id)
                  : []),
              ];
        const maxMight =
          "hand" in from && from.maxMight !== undefined
            ? amountValue(state, resolution, from.maxMight)
            : undefined;
        if ("hand" in from && from.reveal)
          for (const id of inspected) reveal(state, state.cards[id]);
        const options =
          "hand" in from
            ? inspected.filter(
                (id) =>
                  (!from.kind || hasCardKind(definition(state.cards[id]), from.kind)) &&
                  (from.maxMight === undefined ||
                    (maxMight !== undefined && might(state, state.cards[id]) <= maxMight)) &&
                  (!from.domain || definition(state.cards[id]).domains.includes(from.domain)) &&
                  (!from.tag || tags(state, state.cards[id]).includes(from.tag)) &&
                  (from.maxEnergy === undefined ||
                    definition(state.cards[id]).cost.energy <= from.maxEnergy) &&
                  (!from.exceptKind ||
                    !hasCardKind(definition(state.cards[id]), from.exceptKind)) &&
                  (!from.keyword || keyword(state, state.cards[id], from.keyword) > 0),
              )
            : inspected;
        (resolution.selections ??= {})[effect.key] = [];
        const max = Math.min(effect.max, options.length);
        if (!max) break;
        state.prompt = {
          type: "selectCards",
          player: affectedPlayer,
          key: effect.key,
          options,
          min: Math.min(effect.min ?? 1, max),
          max,
          public: "board" in from || !!from.reveal || !!effect.public,
        };
        return;
      }
      case "putOnDeck": {
        // Placing a card is not recycling, drawing, discarding, or revealing it.
        const ordered = effect.position === "top" ? [...cards].reverse() : cards;
        for (const card of ordered) {
          relocate(state, card, "deck");
          if (card.zone !== "deck") continue;
          if (effect.position === "top") {
            const deck = state.players[card.owner].deck;
            deck.splice(deck.indexOf(card.id), 1);
            deck.unshift(card.id);
          }
          event(state, {
            type: effect.position === "top" ? "placedOnDeckTop" : "placedOnDeckBottom",
            player: card.owner,
            amount: 1,
          });
        }
        break;
      }
      case "discardCards":
        discard(state, cards);
        break;
      case "revealTopRune": {
        const id = state.players[item.controller].runeDeck[0];
        const rune = id ? state.cards[id] : undefined;
        (resolution.selections ??= {})[effect.key] = rune
          ? [{ id: rune.id, version: rune.version }]
          : [];
        rememberCards(state, resolution, effect.key, rune ? [rune] : []);
        if (rune) reveal(state, rune);
        break;
      }
      case "ifDomain":
        if (resolution.remembered?.[effect.key]?.[0]?.domains.includes(effect.domain))
          resolution.remaining.unshift(...effect.effects);
        break;
      case "reflexive": {
        if (effect.destination !== undefined) {
          const ref = effect.subject === undefined ? undefined : item.targets[effect.subject]?.[0];
          if (
            !(resolution.movements?.[effect.destination] ?? []).some(
              (move) =>
                !ref || (move.subject.id === ref.id && move.subject.version === ref.version),
            )
          )
            break;
        }
        const batch =
          effect.batch === undefined
            ? undefined
            : ((resolution.reflexiveBatches ??= {})[effect.batch] ??= state.nextId++);
        const linkedCards =
          effect.selection === undefined
            ? undefined
            : (resolution.selections?.[effect.selection] ?? []);
        const subject =
          effect.subject === undefined ? linkedCards?.[0] : item.targets[effect.subject]?.[0];
        state.triggers.push({
          order: state.nextId,
          id: `trigger:${state.nextId++}`,
          controller: item.controller,
          eventPlayer: item.eventPlayer,
          batch,
          bonusDamage: item.bonusDamage,
          source: {
            ...item.source,
            live:
              effect.destination === undefined && !effect.atEventLocation
                ? item.source.live
                : false,
            linkedSubject: subject,
            linkedCards,
            location: effect.atEventLocation
              ? item.eventLocation
              : effect.destination === undefined
                ? item.source.location
                : item.destinations?.[effect.destination],
          },
          subject,
          ability: effect.ability,
          remembered: effect.inheritMemory
            ? {
                [effect.inheritMemory.to]: structuredClone(
                  resolution.remembered?.[effect.inheritMemory.from] ?? [],
                ),
              }
            : undefined,
        });
        break;
      }
      case "onKill": {
        const source = effect.source ? recipients(state, item, effect.source)[0] : item.source;
        if (!source) break;
        (resolution.onKill ??= []).push({
          subjects: cards.map((card) => ({ id: card.id, version: card.version })),
          ability: effect.ability,
          source: { id: source.id, version: source.version },
          each: effect.each,
        });
        break;
      }
      case "inspectDeck": {
        const revealer = effect.revealBy === "self" ? item.controller : affectedPlayer;
        if (effect.reveal && effect.amount !== 0)
          prepareDeckReveal(state, revealer, affectedPlayer);
        const deck = state.players[affectedPlayer].deck;
        const stop =
          effect.amount === "untilUnit"
            ? deck.findIndex((id) => definition(state.cards[id]).kind === "unit")
            : -1;
        const inspected = deck.slice(
          0,
          effect.amount === "untilUnit" ? (stop < 0 ? deck.length : stop + 1) : effect.amount,
        );
        const inspector = effect.inspector === "self" ? item.controller : affectedPlayer;
        event(state, {
          type: effect.reveal ? "revealedDeck" : "lookedAtDeck",
          player: affectedPlayer,
          amount: inspected.length,
        });
        if (effect.reveal) for (const id of inspected) reveal(state, state.cards[id]);
        if (effect.remember)
          (resolution.inspected ??= {})[effect.remember] = inspected.map(
            (id) => state.cards[id].cardId,
          );
        const selection = effect.select;
        const maxMight =
          selection?.maxMight === undefined
            ? undefined
            : amountValue(state, resolution, selection.maxMight);
        const inspection: DeckInspection = {
          type: "inspectDeck",
          remainder: effect.remainder,
          player: inspector,
          cards: inspected,
          options: selection
            ? inspected.filter(
                (id) =>
                  (!selection.kind || hasCardKind(definition(state.cards[id]), selection.kind)) &&
                  (!selection.kinds ||
                    selection.kinds.some((kind) =>
                      hasCardKind(definition(state.cards[id]), kind),
                    )) &&
                  (selection.maxEnergy === undefined ||
                    definition(state.cards[id]).cost.energy <= selection.maxEnergy) &&
                  (selection.maxPower === undefined ||
                    definition(state.cards[id]).cost.power <= selection.maxPower) &&
                  (selection.minEnergy === undefined ||
                    definition(state.cards[id]).cost.energy >= selection.minEnergy) &&
                  (selection.maxMight === undefined ||
                    (maxMight !== undefined &&
                      (definition(state.cards[id]).might ?? 0) <= maxMight)),
              )
            : [],
          optional: effect.select?.optional ?? false,
          max: effect.select ? (effect.select.max ?? 1) : 0,
          key: effect.select?.key,
          destination: effect.select?.destination,
          revealSelection: effect.select?.reveal,
          orderRemainder: effect.orderRemainder,
          reveal: effect.reveal ?? false,
        };
        beginInspection(state, inspection, revealer);
        return;
      }
      case "recycleCards":
        beginRecycling(state, affectedPlayer, cards);
        if (state.prompt) return;
        break;
      case "recycleUnselected": {
        const kept = new Set(
          effect.keys.flatMap((key) =>
            (resolution.selections?.[key] ?? []).map((ref) => `${ref.id}:${ref.version}`),
          ),
        );
        const rest = Object.values(state.cards).filter(
          (card) =>
            effect.from.some((zone) => zone === card.zone) &&
            !kept.has(`${card.id}:${card.version}`),
        );
        beginRecycling(state, item.controller, rest);
        if (state.prompt) return;
        break;
      }
      case "playCard": {
        const energyDiscount =
          effect.banishFirst && resolution.playBanishment
            ? resolution.playBanishment.energyDiscount
            : effect.energyDiscount === undefined
              ? undefined
              : amountValue(state, resolution, effect.energyDiscount);
        if (effect.energyDiscount !== undefined && energyDiscount === undefined) break;
        const sourceUnavailable =
          item.source.requiresSourceOnBoard &&
          (state.cards[item.source.id]?.zone !== "board" ||
            state.cards[item.source.id]?.version !== item.source.version);
        if (effect.banishFirst && !resolution.playBanishment) {
          resolution.playBanishment = { cards: [], energyDiscount };
          for (const card of cards) {
            if (
              definition(card).kind === "unit" &&
              (sourceUnavailable ||
                (effect.location === "hereIfUnit" && !sourceLocation(state, item.source)))
            )
              continue;
            const location = card.location;
            relocate(state, card, "banished");
            recordBanish(state, card, item.controller, item.source.id);
            if (card.zone === "banished")
              resolution.playBanishment.cards.push({
                ref: { id: card.id, version: card.version },
                location,
              });
          }
        }
        const playableCards = effect.banishFirst
          ? (resolution.playBanishment?.cards ?? []).flatMap(({ ref }) => {
              const card = state.cards[ref.id];
              return card?.zone === "banished" && card.version === ref.version ? [card] : [];
            })
          : cards;
        const playController =
          effect.banishFirst && effect.controller === "owner"
            ? [state.turnPlayer, other(state.turnPlayer)].find((player) =>
                playableCards.some((card) => card.owner === player),
              )
            : item.controller;
        const group =
          effect.banishFirst && effect.controller === "owner"
            ? playableCards.filter((card) => card.owner === playController)
            : playableCards;
        if (group.length > 1 && !resolution.playOrder) {
          resolution.remaining.unshift(effect);
          state.prompt = {
            type: "playOrder",
            player: playController!,
            cards: group.map((card) => card.id),
          };
          return;
        }
        const orderedCards = resolution.playOrder
          ? resolution.playOrder.flatMap((id) => group.filter((card) => card.id === id))
          : group;
        resolution.playOrder = undefined;
        for (const card of orderedCards) {
          const controller = effect.controller === "owner" ? card.owner : item.controller;
          const originalLocation =
            resolution.playBanishment?.cards.find((entry) => entry.ref.id === card.id)?.location ??
            card.location;
          const requiresHere = effect.location === "hereIfUnit" && definition(card).kind === "unit";
          const location =
            effect.battlefieldTarget !== undefined
              ? targetedBattlefield(state, item, effect.battlefieldTarget)
              : effect.location === "original"
                ? originalLocation
                : effect.location === "base"
                  ? base(controller)
                  : requiresHere
                    ? sourceLocation(state, item.source)
                    : undefined;
          if ((requiresHere || effect.battlefieldTarget !== undefined) && !location) continue;
          const locationRequirements: NonNullable<PendingPlay["locationRequirements"]> =
            effect.location === "controlledBattlefield" || effect.location === "battlefield"
              ? [effect.location]
              : [];
          if (effect.location === "originalOrBase")
            locationRequirements.push({
              oneOf: [
                ...new Set([base(controller), ...(originalLocation ? [originalLocation] : [])]),
              ],
            });
          if (definition(card).kind === "unit") {
            if (sourceUnavailable) continue;
            const hiddenLocation = item.spell
              ? item.source.location
              : item.source.requiresSourceOnBoard
                ? sourceLocation(state, item.source)
                : undefined;
            if (hiddenLocation && controller === item.controller)
              locationRequirements.push(hiddenLocation);
          }
          queuePlay(state, card, controller, {
            afterPlay: effect.afterPlay
              ? {
                  controller: item.controller,
                  source: { ...item.source },
                  ability: effect.afterPlay,
                }
              : undefined,
            ignoreCost: effect.ignoreCost,
            cost: effect.cost,
            recycleAfter: effect.recycleAfter,
            banishAfter: effect.banishAfter,
            energyDiscount,
            locationRequirements,
            location,
            ...(effect.banishFirst && effect.location === "original"
              ? { replayToOriginalLocation: true }
              : {}),
            additionalLocation:
              effect.location === "hereOptionalIfUnit" && definition(card).kind === "unit"
                ? sourceLocation(state, item.source)
                : undefined,
          });
        }
        if (playableCards.length > group.length) resolution.remaining.unshift(effect);
        else resolution.playBanishment = undefined;
        break;
      }
      case "delay": {
        if (effect.event === "end" && state.phase === "end") break;
        const subjects = effect.to
          ? cards.map((card) => ({ id: card.id, version: card.version }))
          : [undefined];
        for (const subject of subjects)
          (state.delayedTriggers ??= []).push({
            id: `delayed:${state.nextId++}`,
            controller: item.controller,
            source: {
              ...item.source,
              live: false,
              location: effect.atEventLocation ? item.eventLocation : item.source.location,
            },
            event: effect.event,
            eventPlayer:
              effect.eventPlayer === "opponent"
                ? other(item.controller)
                : effect.eventPlayer === "self"
                  ? item.controller
                  : undefined,
            eventLocation: item.eventLocation,
            filter: effect.filter,
            ability: effect.ability,
            remembered: resolution.remembered ? structuredClone(resolution.remembered) : undefined,
            subject,
            once: effect.once ?? (effect.event === "end" || effect.event === "main"),
            remaining: effect.occurrences,
          });
        break;
      }
      case "replaceBattlefield": {
        const field = state.battlefields.find(
          (field) => field.id === (item.eventLocation ?? item.source.location),
        );
        if (field) replaceBattlefield(state, field, effect.cardId, item.controller);
        break;
      }
      case "swapBattlefieldBack": {
        const field = state.battlefields.find(
          (field) => field.id === (item.eventLocation ?? item.source.location),
        );
        if (!field || !getGameplayCard(field.cardId).token || !field.replacedCards?.length) break;
        if (field.replacedCards.length === 1)
          restoreBattlefield(state, field, field.replacedCards[0].id, item.controller);
        else
          state.prompt = {
            type: "choice",
            player: item.controller,
            options: field.replacedCards.map((card) => ({
              label: getGameplayCard(card.cardId).name,
              effects: [{ type: "restoreBattlefield", location: field.id, objectId: card.id }],
            })),
          };
        break;
      }
      case "restoreBattlefield": {
        const field = state.battlefields.find((field) => field.id === effect.location);
        if (field) restoreBattlefield(state, field, effect.objectId, item.controller);
        break;
      }
      case "win":
        state.winner = item.controller;
        state.phase = "finished";
        state.prompt = undefined;
        event(state, { type: "won", player: item.controller });
        break;
      case "returnChampion": {
        for (const champion of cards) {
          if (
            champion.zone === "trash" &&
            !Object.values(state.cards).some(
              (card) => card.owner === item.controller && card.zone === "champion",
            )
          )
            relocate(state, champion, "champion");
        }
        break;
      }
      case "recycle": {
        const options =
          effect.from === "trash"
            ? [...p.trash]
            : board(state, item.controller)
                .filter((card) => definition(card).kind === "rune")
                .map((card) => card.id);
        const count = Math.min(options.length, effect.amount);
        if (count) {
          state.prompt = {
            type: "cards",
            player: item.controller,
            reason: "recycle",
            options,
            min: count,
            max: count,
          };
          return;
        }
        break;
      }
      case "ifRemembered": {
        const remembered = resolution.remembered?.[effect.key]?.[0];
        if (!remembered) break;
        const controller = effect.controller === "self" ? item.controller : other(item.controller);
        resolution.remaining.unshift(
          ...((!effect.controller || remembered.controller === controller) &&
          (!effect.kind || hasCardKind(remembered, effect.kind)) &&
          (effect.maxMight === undefined || remembered.might <= effect.maxMight) &&
          (effect.minMight === undefined || remembered.might >= effect.minMight) &&
          (!effect.lowestEnergyAmong ||
            effect.lowestEnergyAmong.every((key) =>
              (resolution.remembered?.[key] ?? []).every(
                (other) => remembered.energy <= other.energy,
              ),
            )) &&
          (!effect.anyTag || effect.anyTag.some((tag) => remembered.tags.includes(tag))) &&
          (!effect.unitsAtLocation ||
            (!!remembered.location &&
              units(
                state,
                effect.unitsAtLocation.relation === "any"
                  ? undefined
                  : effect.unitsAtLocation.relation === "friendly"
                    ? item.controller
                    : other(item.controller),
                remembered.location,
              ).length === effect.unitsAtLocation.count))
            ? effect.effects
            : (effect.otherwise ?? [])),
        );
        break;
      }
      case "ifCard": {
        const card = cards[0];
        if (!card) break;
        const applies =
          typeof effect.condition === "object"
            ? "maxMight" in effect.condition
              ? might(state, card) <= effect.condition.maxMight
              : keyword(state, card, effect.condition.keyword) > 0
            : effect.condition === "empowered"
              ? !!card.empowered
              : effect.condition === "equipment"
                ? tags(state, card).includes("Equipment")
                : effect.condition === "attacking"
                  ? matches(state, card, { attacking: true }, item.controller, item.source)
                  : effect.condition === "stunned"
                    ? card.stunned
                    : effect.condition === "equipped"
                      ? attachments(state, card).some((gear) =>
                          tags(state, gear).includes("Equipment"),
                        )
                      : !!card.location &&
                        units(state, card.controller, card.location).length === 1;
        resolution.remaining.unshift(...(applies ? effect.effects : (effect.otherwise ?? [])));
        break;
      }
      case "ifCount":
        if (
          effect.atLeast
            ? recipients(state, item, effect.of).length >= effect.count
            : recipients(state, item, effect.of).length === effect.count
        )
          resolution.remaining.unshift(...effect.effects);
        break;
      case "if":
        if (
          conditionMet(
            state,
            effect.condition,
            item.controller,
            state.cards[item.source.id]?.version === item.source.version
              ? state.cards[item.source.id]
              : undefined,
            sourceLocation(state, item.source),
            undefined,
            item.isAbility && !item.spell ? undefined : item.source.id,
          )
        )
          resolution.remaining.unshift(...effect.effects);
        else resolution.remaining.unshift(...(effect.otherwise ?? []));
        break;
      case "increaseNonTokenUnitCost":
        p.nonTokenUnitCostIncrease = (p.nonTokenUnitCostIncrease ?? 0) + effect.amount;
        break;
      case "banishHandAndTrash": {
        const ids = [...p.hand, ...p.trash];
        for (const id of ids) {
          const card = state.cards[id];
          relocate(state, card, "banished");
          recordBanish(state, card, item.controller, item.source.id);
        }
        break;
      }
      case "nameSpell": {
        const policy = state.standardPolicy;
        const names = gameplayCards
          .filter(
            (card) =>
              !card.token &&
              hasCardKind(card, "spell") &&
              (!policy ||
                ((!policy.sets || nameInStandardSets(card.name, policy.sets)) &&
                  !riftboundConstructedBan(card.name, "standard", policy.banList))),
          )
          .map((card) => card.name);
        if (!names.length) break;
        state.prompt = {
          type: "choice",
          publicChoice: true,
          player: item.controller,
          options: [...new Set(names)]
            .sort()
            .map((name) => ({ label: name, effects: [{ type: "rememberSpellName", name }] })),
        };
        return;
      }
      case "rememberSpellName":
        for (const card of recipients(state, item, "self"))
          (card.namedSpells ??= {})[item.source.rulesTextId ?? "native"] = effect.name;
        break;
      case "nextUnit":
        (p.nextUnitPlays ??= []).push({
          energyDiscount: effect.energyDiscount,
          powerDiscount: effect.powerDiscount,
          anyBattlefield: effect.anyBattlefield,
          accelerate: effect.accelerate,
          trigger: effect.trigger && structuredClone(effect.trigger),
        });
        break;
      case "nextCardDiscount":
        (p.nextCardDiscounts ??= []).push({
          energy: effect.energy,
          power: effect.power,
          afterOrder: state.nextId++,
        });
        break;
      case "nextSpell":
        if (effect.repeat) p.nextSpellRepeat = (p.nextSpellRepeat ?? 0) + 1;
        p.nextSpellDiscount = (p.nextSpellDiscount ?? 0) + (effect.energyDiscount ?? 0);
        p.nextSpellDamage = (p.nextSpellDamage ?? 0) + (effect.bonusDamage ?? 0);
        break;
      case "preventEffectDamage":
        state.preventEffectDamage = true;
        break;
      case "allowPlayFromHand":
        (p.playAllowances ??= []).push({
          ...effect.allowance,
          id: `allowance:${state.nextId++}`,
          source: { id: item.source.id, version: item.source.version },
          turn: state.turn,
        });
        event(state, {
          type: "playAllowanceGranted",
          player: item.controller,
          source: item.source.id,
        });
        break;
      case "forbidPlay":
        if (effect.spellsOnly) state.players[affectedPlayer].cannotPlaySpells = true;
        else state.players[affectedPlayer].cannotPlay = true;
        break;
      case "forbidMove":
        for (const card of cards) {
          if (card.zone !== "board") continue;
          const forbidden = (card.cannotMoveBy ??= []);
          if (!forbidden.includes(affectedPlayer)) forbidden.push(affectedPlayer);
        }
        break;
      case "drawCards": {
        const drawn: CardInstance[] = [];
        for (const card of cards) {
          if (card.zone !== "deck" || card.owner !== affectedPlayer) continue;
          relocate(state, card, "hand");
          recordDraw(state, affectedPlayer);
          drawn.push(card);
        }
        recordDrawBatch(state, affectedPlayer, drawn);
        break;
      }
      case "gainXp": {
        const amount = amountValue(state, resolution, effect.amount);
        if (amount !== undefined) gainXp(state, affectedPlayer, amount);
        break;
      }
      case "draw": {
        const amount = amountValue(state, resolution, effect.amount);
        if (amount !== undefined) draw(state, affectedPlayer, amount);
        break;
      }
      case "trashCards":
        for (const card of cards) {
          if (card.zone !== "deck" && card.zone !== "banished") continue;
          relocate(state, card, "trash");
          event(state, { type: "trashed", player: card.owner, card: card.id, cardId: card.cardId });
        }
        break;
      case "banishTop": {
        // Core 432.1.b: direct deck transfers cause burnout, unlike look/reveal.
        const top = transferFromDeck(
          state,
          affectedPlayer,
          effect.amount,
          "banished",
          item.controller,
        );
        resolution.selections ??= {};
        if (effect.playableUntilNextEnding)
          for (const card of top) card.banishedPlayPermission = { player: item.controller };
        resolution.selections[effect.remember] = top.map((card) => ({
          id: card.id,
          version: card.version,
        }));
        break;
      }
      case "ifShowedOff":
        resolution.remaining.unshift(
          ...(item.source.shownOff?.[effect.instance]?.length
            ? effect.effects
            : (effect.otherwise ?? [])),
        );
        break;
      case "burn": {
        const burned = burn(state, affectedPlayer, effect.amount, item.source);
        if (effect.remember) rememberCards(state, resolution, effect.remember, burned);
        break;
      }
      case "trashTop": {
        const burned = transferFromDeck(state, affectedPlayer, effect.amount, "trash");
        if (effect.remember) rememberCards(state, resolution, effect.remember, burned);
        break;
      }
      case "remember": {
        const remembered = recipients(state, item, effect.from);
        rememberCards(state, resolution, effect.key, remembered);
        (resolution.selections ??= {})[effect.key] = remembered.map((card) => ({
          id: card.id,
          version: card.version,
        }));
        break;
      }
      case "discardHand":
        discard(
          state,
          [...state.players[affectedPlayer].hand].map((id) => state.cards[id]),
        );
        break;
      case "choose":
        state.prompt = {
          type: "choice",
          ...(effect.publicChoice && { publicChoice: true }),
          player: affectedPlayer,
          options: effect.options.map((option) => ({ ...option })),
        };
        return;
      case "collectMightyUnit": {
        const legend = board(state, item.controller).find((card) => card.zone === "legend");
        if (!legend) break;
        const domains = definition(legend).domains;
        const options = [...new Set(p.collection)].flatMap((cardId) => {
          const candidate = getGameplayCard(cardId);
          if (
            !candidate.behavior ||
            candidate.token ||
            !hasCardKind(candidate, "unit") ||
            (candidate.might ?? 0) < 5 ||
            candidate.domains.some((d) => !domains.includes(d))
          )
            return [];
          return [
            { label: candidate.name, effects: [{ type: "takeFromCollection" as const, cardId }] },
          ];
        });
        if (!options.length) break;
        state.prompt = { type: "choice", player: item.controller, options };
        return;
      }
      case "takeFromCollection": {
        const index = p.collection?.indexOf(effect.cardId) ?? -1;
        requireLegal(p.collection && index >= 0, "Card is outside the registered collection");
        p.collection.splice(index, 1);
        const card = createInstance(state, effect.cardId, item.controller, "hand");
        reveal(state, card);
        p.hand.push(card.id);
        break;
      }
      case "createUnit":
      case "createGear":
      case "createUnitToken": {
        const permanent = getGameplayCard(effect.cardId);
        if (effect.type === "createGear") {
          requireLegal(hasCardKind(permanent, "gear"), "Expected gear to create");
        } else if (effect.type === "createUnit") {
          requireLegal(hasCardKind(permanent, "unit"), "Expected a unit to create");
        } else {
          requireLegal(
            permanent.token && permanent.kind === "unit",
            "Expected a unit token to create",
          );
        }
        if (effect.type === "createUnitToken" && effect.here) {
          const here = sourceLocation(state, item.source);
          if (here)
            createPermanentAt(
              state,
              affectedPlayer,
              permanent.id,
              here,
              effect.ready,
              item.source.id,
              effect.duration,
            );
          break;
        }
        const locations =
          permanent.kind === "gear" && !permanent.behavior?.keywords?.deploy
            ? [base(affectedPlayer)]
            : playLocations(state, affectedPlayer, permanent);
        if (!locations.length) break;
        if (locations.length === 1) {
          createPermanentAt(
            state,
            affectedPlayer,
            permanent.id,
            locations[0],
            effect.ready,
            item.source.id,
            effect.duration,
          );
          break;
        }
        state.prompt = {
          type: "token",
          createSource: item.source.id,
          creationDuration: effect.duration,
          player: affectedPlayer,
          cardId: permanent.id,
          locations,
          ready: effect.ready,
        };
        return;
      }
      case "createCardInPile": {
        const def = getGameplayCard(effect.cardId);
        requireLegal(
          hasAnyCardKind(def, ["unit", "gear", "spell"]),
          "Expected a main-deck card or token",
        );
        const zone =
          effect.destination === "deckTop" || effect.destination === "deckBottom"
            ? "deck"
            : effect.destination;
        const card = createInstance(state, effect.cardId, affectedPlayer, zone);
        card.creationDuration = effect.duration;
        const visible =
          zone === "trash" || zone === "banished" ? { card: card.id, cardId: card.cardId } : {};
        event(state, {
          type: "cardCreated",
          player: affectedPlayer,
          source: item.source.id,
          ...visible,
        });
        if (def.token) {
          card.zone = "removed";
          event(state, { type: "ceased", player: affectedPlayer, ...visible });
        } else if (zone !== "banished") {
          const pile = state.players[affectedPlayer][zone];
          if (effect.destination === "deckTop") pile.unshift(card.id);
          else pile.push(card.id);
        }
        break;
      }
      case "createSpell": {
        requireLegal(getGameplayCard(effect.cardId).kind === "spell", "Expected a spell to create");
        const spell = createInstance(state, effect.cardId, affectedPlayer, "chain");
        spell.creationDuration = effect.duration;
        event(state, {
          type: "spellCreated",
          player: affectedPlayer,
          card: spell.id,
          cardId: spell.cardId,
          source: item.source.id,
        });
        queuePlay(state, spell, affectedPlayer, { createdOnChain: true });
        break;
      }
      case "createRune": {
        requireLegal(getGameplayCard(effect.cardId).kind === "rune", "Expected a rune to create");
        const rune = createInstance(state, effect.cardId, affectedPlayer, "board");
        rune.location = base(affectedPlayer);
        rune.ready = effect.ready;
        rune.creationDuration = effect.duration;
        event(state, {
          type: "runeCreated",
          player: affectedPlayer,
          card: rune.id,
          cardId: rune.cardId,
          location: rune.location,
          source: item.source.id,
        });
        break;
      }
      case "channel":
        if (
          channel(state, affectedPlayer, effect.amount, effect.exhausted) < effect.amount &&
          effect.drawIfShort
        )
          draw(state, affectedPlayer, effect.drawIfShort);
        break;
      case "predict": {
        const count = amountValue(state, resolution, effect.amount ?? 1);
        if (count === undefined || count <= 0) break;
        if (count !== 1) {
          resolution.remaining.unshift({
            type: "inspectDeck",
            amount: count,
            remainder: "predictRemainder",
            orderRemainder: true,
            select: { optional: true, max: count, destination: "recycle" },
          });
          break;
        }
        const top = p.deck[0];
        if (top) {
          beginInspection(
            state,
            { type: "predict", player: item.controller, cards: [top] },
            item.controller,
          );
          return;
        }
        break;
      }
      case "disempower":
        for (const card of cards) disempower(state, card, item.controller, item.source.id);
        break;
      case "empower": {
        const batchSeen = new Set<string>();
        for (const card of cards) {
          if (card.zone !== "board" && card.zone !== "legend") continue;
          const count = empowermentCount(card);
          if (count >= maximumEmpowerments(state, card)) continue;
          card.empowermentCount = count + 1;
          card.empowered = true;
          event(state, {
            type: "empowered",
            card: card.id,
            source: item.source.id,
            player: item.controller,
          });
          emit(state, "empower", item.controller, card, card.location, { batchSeen });
        }
        break;
      }
      case "skipCombatDamageStep":
        if (state.showdown?.combat && !state.showdown.closed) state.showdown.skipDamageStep = true;
        break;
      case "skipMove":
        for (const card of cards)
          if (card.zone === "board") (card.skipMoves ??= []).push(structuredClone(item.source));
        break;
      case "skipNextTurn":
      case "skipNextMainPhase":
      case "skipNextEndingPhase":
      case "skipNextExpirationStep":
      case "skipNextEndingStep":
      case "skipNextScoringStep": {
        const player = state.players[affectedPlayer];
        const counter = {
          skipNextTurn: "pendingTurnSkips",
          skipNextMainPhase: "pendingMainPhaseSkips",
          skipNextEndingPhase: "pendingEndingPhaseSkips",
          skipNextExpirationStep: "pendingExpirationStepSkips",
          skipNextEndingStep: "pendingEndingStepSkips",
          skipNextScoringStep: "pendingScoringSkips",
        } as const;
        const key = counter[effect.type];
        player[key] = (player[key] ?? 0) + 1;
        break;
      }
      case "skipConquerPoint":
        (state.players[affectedPlayer].skipConquerPoints ??= []).push(structuredClone(item.source));
        break;
      case "grantFlow":
        for (const card of cards)
          if (definition(card).kind === "spell")
            (card.grantedFlow ??= []).push(
              structuredClone(effect.cost === "printed" ? definition(card).cost : effect.cost),
            );
        break;
      case "grantEnemyUntargetable":
        for (const card of cards) if (card.zone === "board") card.enemyUntargetableThisTurn = true;
        break;
      case "grantActivated":
        for (const card of cards)
          if (card.zone === "board" || card.zone === "legend")
            (card.grantedActivated ??= []).push(structuredClone(effect.ability));
        break;
      case "grantTrigger":
        for (const card of cards)
          if (card.zone === "board")
            (card.grantedTriggers ??= []).push(structuredClone(effect.trigger));
        break;
      case "weaponmaster": {
        const gear = cards[0],
          unit = recipients(state, item, "self")[0];
        if (!gear || !unit || gear.zone !== "board" || unit.zone !== "board") break;
        // Weaponmaster references inactive Equip text, but never activates that ability (821.1.c).
        const options = (definition(gear).behavior?.activated ?? [])
          .flatMap((ability, index) => activationCostOptions(index, ability))
          .flatMap(({ id, ability }) => {
            if (ability.keyword !== "equip") return [];
            const cost = ability.cost ?? { energy: 0, power: 0, domains: [] };
            return [
              {
                ability: id,
                cost: {
                  ...cost,
                  energy: Math.max(
                    0,
                    cost.energy -
                      activatedEnergyDiscount(
                        state,
                        ability,
                        [[{ id: unit.id, version: unit.version }]],
                        item.controller,
                        sourceOf(gear),
                      ),
                  ),
                  power: Math.max(0, cost.power - 1),
                },
                cardCosts: ability.cardCosts,
                exhaust: ability.exhaust,
                xpCost: ability.xpCost,
              },
            ];
          });
        if (!options.length) break;
        state.prompt = {
          type: "equipPayment",
          player: item.controller,
          gear: { id: gear.id, version: gear.version },
          unit: { id: unit.id, version: unit.version },
          options,
        };
        return;
      }
      case "detach": {
        const unit = effect.unit ? recipients(state, item, effect.unit)[0] : undefined;
        for (const card of cards)
          if (
            card.zone === "board" &&
            (!effect.unit ||
              (unit && card.attachedTo?.id === unit.id && card.attachedTo.version === unit.version))
          )
            detach(state, card);
        break;
      }
      case "attach": {
        const unit = recipients(state, item, effect.unit)[0];
        if (unit)
          for (const card of cards) {
            if (
              attach(state, card, unit, item.controller) &&
              "keyword" in item.ability &&
              item.ability.keyword === "equip"
            )
              event(state, {
                type: "equipped",
                player: item.controller,
                card: unit.id,
                source: card.id,
              });
          }
        break;
      }
      case "takeControl": {
        // Control and recall preserve the board incarnation and its statuses (191, 456).
        const source = state.cards[item.source.id];
        const windowActive =
          !effect.untilSourceLeaves ||
          (source?.zone === "board" && source.version === item.source.version);
        const controlled = cards.filter((card) => windowActive && card.zone === "board");
        if (effect.remember)
          (resolution.selections ??= {})[effect.remember] = controlled.map((card) => ({
            id: card.id,
            version: card.version,
          }));
        for (const card of controlled) {
          card.controlBase ??= card.controller;
          const id = `control:${state.nextId++}`;
          (card.controlEffects ??= []).push({
            id,
            controller: affectedPlayer,
            ...(effect.untilSourceLeaves
              ? { untilSourceLeaves: { id: item.source.id, version: item.source.version } }
              : {}),
          });
          changeController(state, card, affectedPlayer);
          if (effect.recall) recall(state, card);
          // End-of-turn delayed abilities cannot be created after the ending step began (359.3.e.16).
          if (effect.releaseAtEnd && state.phase !== "end")
            (state.delayedTriggers ??= []).push({
              id: `delayed:${state.nextId++}`,
              controller: item.controller,
              source: {
                ...item.source,
                live: false,
                controlEffect: { id, unit: { id: card.id, version: card.version } },
              },
              event: "end",
              once: true,
              ability: {
                effects: [{ type: "releaseControl", recall: effect.releaseAtEnd.recall }],
              },
            });
        }
        break;
      }
      case "releaseControl": {
        const effectRef = item.source.controlEffect;
        const card = effectRef && state.cards[effectRef.unit.id];
        if (!card || card.zone !== "board" || card.version !== effectRef.unit.version) break;
        if (!card.controlEffects?.some((entry) => entry.id === effectRef.id)) break;
        card.controlEffects = card.controlEffects.filter((entry) => entry.id !== effectRef.id);
        const controller = card.controlEffects.at(-1)?.controller ?? card.controlBase;
        if (controller) changeController(state, card, controller);
        if (effect.recall) recall(state, card);
        break;
      }
      case "activateConquerEffects":
        // Activate only these units' named effects; no conquer event occurs (383.4.g).
        for (const controller of [state.turnPlayer, other(state.turnPlayer)]) {
          for (const card of cards.filter(
            (card) =>
              card.zone === "board" &&
              definition(card).kind === "unit" &&
              card.controller === controller,
          )) {
            for (const { id: abilityId, trigger, grantedBy } of triggeredAbilities(state, card)) {
              if (
                !triggerMatchesEvent(trigger, "conquer") ||
                (trigger.oncePerTurn && triggerPerformed(state, card, abilityId)) ||
                trigger.activeZone ||
                trigger.scope === "enemy" ||
                !conditionMet(state, trigger.condition, controller, undefined, card.location, card)
              )
                continue;
              state.triggers.push({
                order: state.nextId,
                id: `trigger:${state.nextId++}`,
                controller,
                source: { ...sourceOf(card), linkSource: grantedBy },
                abilityId,
                eventLocation: card.location,
                ability: trigger,
              });
            }
          }
        }
        break;
      case "exchangeLocations": {
        const first = recipients(state, item, effect.first)[0];
        const second = recipients(state, item, effect.second)[0];
        if (first?.location && second?.location && first.id !== second.id)
          moveGroup(
            state,
            [
              { card: first, destination: second.location },
              { card: second, destination: first.location },
            ],
            item.controller,
          );
        break;
      }
      case "moveToLocation": {
        const destination = recipients(state, item, effect.of)[0]?.location;
        if (
          destination &&
          (!effect.battlefieldOnly || state.battlefields.some((field) => field.id === destination))
        )
          moveUnits(state, cards, destination, affectedPlayer);
        break;
      }
      case "moveToSourceBattlefield": {
        const destination = sourceLocation(state, item.source);
        if (destination && state.battlefields.some((field) => field.id === destination))
          moveUnits(state, cards, destination, item.controller);
        break;
      }
      case "moveToEventLocation":
        if (item.eventLocation) moveUnits(state, cards, item.eventLocation, item.controller);
        break;
      case "moveToEventDestination":
        if (item.movement) moveUnits(state, cards, item.movement.destination, item.controller);
        break;
      case "moveToBase":
        if (effect.player !== undefined) {
          moveUnits(state, cards, base(affectedPlayer), item.controller, undefined, affectedPlayer);
          break;
        }
        for (const controller of ["p1", "p2"] as const)
          moveUnits(
            state,
            cards.filter((card) => card.controller === controller),
            base(controller),
            item.controller,
          );
        break;
      case "moveToBattlefield": {
        const destination = targetedBattlefield(state, item, effect.battlefieldTarget);
        if (destination) moveUnits(state, cards, destination, item.controller);
        if (effect.mightBonus !== undefined) {
          // The linked unit is identified before movement changes its target legality.
          // A movement payment suspends the instruction before the Might gain.
          if (state.prompt) {
            const key = `moveBonus:${state.nextId++}`;
            (resolution.selections ??= {})[key] = cards.map((card) => ({
              id: card.id,
              version: card.version,
            }));
            resolution.remaining.unshift({
              type: "modify",
              to: { selected: key },
              amount: effect.mightBonus,
            });
          } else
            for (const card of cards)
              if (card.zone === "board") card.modifiers.push({ amount: effect.mightBonus });
        }
        break;
      }
      case "move": {
        (resolution.movements ??= {})[effect.choice] = [];
        const destination = item.destinations?.[effect.choice];
        if (destination) {
          const moving = effect.ifMightGreaterThanEnemies
            ? cards.filter(
                (card) =>
                  might(state, card) >
                  units(state, other(card.controller), destination).reduce(
                    (total, enemy) => total + might(state, enemy),
                    0,
                  ),
              )
            : cards;
          moveUnits(
            state,
            moving,
            destination,
            affectedPlayer,
            effect.restriction,
            undefined,
            false,
            effect.choice,
          );
        }
        break;
      }
      case "points":
        if (effect.onTriggerPlay === undefined || item.triggerPlay === effect.onTriggerPlay)
          gainPoints(state, affectedPlayer, effect.amount);
        break;
      case "splitDamage": {
        const amount = amountValue(state, resolution, effect.amount);
        const source = effect.source && recipients(state, item, effect.source)[0];
        if (effect.source && !source) break;
        if (amount !== undefined && amount > 0 && cards.length) {
          state.prompt = {
            type: "splitDamage",
            player: item.controller,
            targets: cards.map((card) => card.id),
            source: source ? { id: source.id, version: source.version } : undefined,
            amount: source
              ? amount
              : amount +
                effectDamageBonus(
                  state,
                  item.controller,
                  cards[0].location,
                  item.bonusDamage,
                  item.source,
                ),
          };
          return;
        }
        break;
      }
      case "damageTogether": {
        // Snapshot all recipients and amounts before marking any damage.
        const groups = effect.groups.map((group) => ({
          cards: recipients(state, item, group.to),
          amount: amountValue(state, resolution, group.amount),
        }));
        const damageBatch = state.events.length + 1;
        const damaged = groups.flatMap((group) =>
          group.amount === undefined
            ? []
            : dealDamage(
                state,
                item.controller,
                group.cards,
                group.amount,
                undefined,
                item.bonusDamage,
                resolution,
                false,
                damageBatch,
              ),
        );
        emitDamage(state, damaged);
        break;
      }
      case "damage": {
        const amount = amountValue(state, resolution, effect.amount);
        const source = effect.source ? recipients(state, item, effect.source)[0] : undefined;
        if (amount !== undefined && (!effect.source || source))
          emitDamage(
            state,
            dealDamage(
              state,
              item.controller,
              cards,
              amount,
              source,
              (item.bonusDamage ?? 0) +
                (effect.bonusDamage === undefined
                  ? 0
                  : (amountValue(state, resolution, effect.bonusDamage) ?? 0)),
              resolution,
            ),
          );
        break;
      }
      case "damageAt": {
        const location = state.battlefields.find(
          (field) => field.id === item.targets[effect.battlefieldTarget]?.[0]?.id,
        )?.id;
        if (location)
          emitDamage(
            state,
            dealDamage(
              state,
              item.controller,
              units(
                state,
                effect.relation === "enemy" ? other(item.controller) : undefined,
                location,
              ),
              effect.amount,
              undefined,
              item.bonusDamage,
              resolution,
            ),
          );
        break;
      }
      case "fight": {
        const first = recipients(
          state,
          item,
          typeof effect.first === "number" ? { target: effect.first } : effect.first,
        )[0];
        const second = recipients(state, item, { target: effect.second })[0];
        if (first && second) {
          const firstMight = might(state, first),
            secondMight = might(state, second);
          const damageBatch = state.events.length + 1;
          const damaged = [
            ...dealDamage(
              state,
              second.controller,
              [first],
              secondMight,
              second,
              0,
              resolution,
              false,
              damageBatch,
            ),
            ...dealDamage(
              state,
              first.controller,
              [second],
              firstMight,
              first,
              0,
              resolution,
              false,
              damageBatch,
            ),
          ];
          emitDamage(state, damaged);
        }
        break;
      }
      case "swapMight": {
        const first = recipients(state, item, effect.first)[0];
        const second = recipients(state, item, effect.second)[0];
        if (!first || !second || first.id === second.id) break;

        const difference = effectiveMight(state, second) - effectiveMight(state, first);
        if (!difference) break;
        const firstChange = replaceHarm(state, item, first, { type: "might", amount: difference });
        const secondChange = replaceHarm(state, item, second, {
          type: "might",
          amount: -difference,
        });
        const appliedFirst = firstChange.type === "might" ? firstChange.amount : 0;
        const appliedSecond = secondChange.type === "might" ? secondChange.amount : 0;
        first.modifiers.push({ amount: appliedFirst });
        second.modifiers.push({ amount: appliedSecond });
        emitMightReductions(
          state,
          item.controller,
          [
            { card: first, amount: -appliedFirst },
            { card: second, amount: -appliedSecond },
          ],
          item.source,
        );
        break;
      }
      case "preventNextDamage":
        for (const card of cards)
          (card.nextDamagePreventions ??= []).push({
            id: `prevention:${state.nextId++}`,
            ...(effect.amount !== undefined ? { remaining: effect.amount } : {}),
            controller: item.controller,
            source: { ...item.source, live: false },
          });
        break;
      case "doubleDamageTaken":
        for (const card of cards)
          (card.damageDoublings ??= []).push({
            id: `doubling:${state.nextId++}`,
            controller: item.controller,
            source: { ...item.source, live: false },
          });
        break;
      case "banishOnDeath":
      case "recallOnDeath":
        for (const card of cards)
          (card.deathReplacements ??= []).push({
            id: `replacement:${state.nextId++}`,
            controller: item.controller,
            source: { ...item.source, live: false },
            kind: effect.type === "banishOnDeath" ? "banish" : "recall",
            cost: effect.type === "recallOnDeath" ? effect.cost : undefined,
          });
        break;
      case "animateGear": {
        for (const card of recipients(state, item, { target: effect.target })) {
          if (card.zone !== "board" || !hasCardKind(definition(card), "gear")) continue;
          const amount = effect.untilTurnEnd?.might ?? definition(card).cost.energy;
          const layers = card.unitGearEffects ?? [];
          card.unitGearEffects = [
            ...layers.filter(
              (layer) =>
                layer.source.id !== item.source.id || layer.source.version !== item.source.version,
            ),
            {
              source: { id: item.source.id, version: item.source.version },
              might: amount,
              ...(effect.untilTurnEnd && { untilTurnEnd: true }),
              timestamp: state.nextId++,
            },
          ];
          detach(state, card);
          event(state, { type: "gearAnimated", card: card.id, source: item.source.id, amount });
        }
        break;
      }
      case "setBaseMight": {
        const amount = amountValue(state, resolution, effect.amount);
        if (amount === undefined) break;
        for (const card of cards)
          if (card.zone === "board") {
            card.baseMightThisTurn = amount;
            card.baseMightSetAt = state.nextId++;
          }
        break;
      }
      case "increaseMightTo":
      case "modify": {
        const amount = amountValue(state, resolution, effect.amount);
        if (amount === undefined) break;
        // Limited non-passive arithmetic is snapshotted when applied (479.4.b).
        const changes: { card: CardInstance; amount: number }[] = [];
        for (const card of cards) {
          let applied =
            effect.type === "increaseMightTo"
              ? Math.max(0, amount - effectiveMight(state, card))
              : amount < 0 && effect.minimum !== undefined
                ? Math.max(amount, Math.min(0, effect.minimum - effectiveMight(state, card)))
                : amount;
          const change = replaceHarm(state, item, card, {
            type: "might",
            amount: applied,
            ...(effect.type === "modify"
              ? { minimum: effect.minimum, duration: effect.duration }
              : {}),
          });
          if (change.type !== "might") continue;
          changes.push({ card, amount: -change.amount });
          card.modifiers.push({
            amount: change.amount,
            ...(change.duration ? { duration: change.duration } : {}),
          });
        }
        emitMightReductions(state, item.controller, changes, item.source);
        break;
      }
      case "grantMightAndKeywords": {
        const source = recipients(state, item, effect.from)[0];
        // An unavailable source has no current characteristics to reference (359.3.e.12).
        if (!source || source.zone !== "board" || definition(source).kind !== "unit") break;
        const amount = might(state, source);
        const grants = keywords.map((name) => ({ name, amount: keyword(state, source, name) }));
        for (const card of cards) {
          card.modifiers.push({ amount });
          for (const grant of grants)
            if (grant.amount > 0)
              card.granted[grant.name] = (card.granted[grant.name] ?? 0) + grant.amount;
        }
        break;
      }
      case "grantAssaultFromShield":
        for (const card of cards)
          if (card.zone === "board" && hasCardKind(definition(card), "unit"))
            card.assaultFromShield = (card.assaultFromShield ?? 0) + 1;
        break;
      case "keyword": {
        const amount = amountValue(state, resolution, effect.amount);
        if (amount === undefined) break;
        for (const card of cards) {
          const granted =
            effect.duration === "permanent"
              ? (card.persistentGranted ??= {})
              : effect.duration === "combat"
                ? (card.combatGranted ??= {})
                : card.granted;
          granted[effect.keyword] = (granted[effect.keyword] ?? 0) + amount;
        }
        break;
      }
      case "kill": {
        // Capture Might before removing the unit or its aura sources, then keep
        // information only for units whose deaths were not replaced.
        if (effect.remember) rememberCards(state, resolution, effect.remember, cards);
        const versions = cards.map((card) => card.version);
        const killed = kill(state, cards, () => itemAttribution(item, affectedPlayer));
        // "If you do" directly references this action; replaced/ignored kills do not qualify.
        if (killed.length && effect.ifKilled) resolution.remaining.unshift(...effect.ifKilled);
        if (effect.remember)
          resolution.remembered![effect.remember] = resolution.remembered![effect.remember].filter(
            (_, index) =>
              (effect.rememberSurvivors &&
                cards[index].zone === "board" &&
                cards[index].version === versions[index]) ||
              killed.some((card) => card.id === cards[index].id),
          );
        break;
      }
      case "ready":
        ready(state, item.controller, cards);
        break;
      case "recall":
        for (const card of cards) recall(state, card);
        break;
      case "exhaust":
        exhaust(state, item.controller, cards);
        break;
      case "stun": {
        const changed = cards.filter((card) => {
          if (card.stunned) return false;
          const change = replaceHarm(state, item, card, { type: "stun" });
          if (change.type === "might") {
            card.modifiers.push({ amount: change.amount });
            return false;
          }
          return true;
        });
        for (const card of changed) card.stunned = true;
        const batchSeen = new Set<string>();
        for (const card of changed) {
          event(state, {
            type: "stunned",
            card: card.id,
            source: item.source.id,
            player: item.controller,
          });
          emit(state, "stun", item.controller, card, card.location, { batchSeen });
        }
        break;
      }
      case "mightCounter":
        for (const card of cards) {
          if (card.zone !== "board" || !hasCardKind(definition(card), "unit")) continue;
          addMightCounters(state, card, 1);
        }
        break;
      case "buff": {
        const changed: CardInstance[] = [];
        for (const card of cards) {
          if (card.buff && effect.alreadyBuffedMight !== undefined) {
            card.modifiers.push({ amount: effect.alreadyBuffedMight });
            continue;
          }
          if (card.buff && !definition(card).behavior?.unlimitedBuffs) continue;
          card.buff++;
          changed.push(card);
        }
        const batchSeen = new Set<string>();
        for (const card of changed) {
          event(state, {
            type: "buffed",
            card: card.id,
            source: item.source.id,
            player: item.controller,
            amount: 1,
          });
          emit(state, "buff", item.controller, card, card.location, { batchSeen });
        }
        break;
      }
      case "buffBonus":
        p.buffBonus = (p.buffBonus ?? 0) + effect.amount;
        break;
      case "return": {
        const returned = cards.filter((card) => {
          const change = replaceHarm(state, item, card, { type: "return" });
          if (change.type === "might") {
            card.modifiers.push({ amount: change.amount });
            return false;
          }
          return true;
        });
        if (effect.remember) rememberCards(state, resolution, effect.remember, cards);
        returnCards(state, returned);
        break;
      }
      case "takeSpellControl": {
        const spell = cards[0];
        const link =
          spell &&
          state.chain.find(
            (entry) => entry.spell === spell.id && entry.source.version === spell.version,
          );
        if (!link) break;
        link.controller = item.controller;
        spell.controller = item.controller;
        event(state, { type: "controlChanged", player: item.controller, card: spell.id });
        if (effect.remakeChoices && !spellChoiceOptions(state, link).next().done) {
          state.prompt = { type: "spellChoices", player: item.controller, chainItem: link.id };
          return;
        }
        break;
      }
      case "counter": {
        const conditionMetFor = (spell: CardInstance | undefined) =>
          !effect.requiresOtherOpponentSpell ||
          (!!spell &&
            (state.players[other(item.controller)].finalizedSpells ?? []).some(
              (ref) => ref.id !== spell.id || ref.version !== spell.version,
            ));
        if (typeof effect.to === "object" && "target" in effect.to) {
          const spec = item.ability.targets?.[effect.to.target];
          if (spec?.kind === "chain") {
            for (const ref of item.targets[effect.to.target] ?? []) {
              const link = state.chain.find((entry) => entry.id === ref.id);
              if (
                !link ||
                counterProtected(state, link.controller) ||
                !conditionMetFor(link.spell ? state.cards[link.spell] : undefined) ||
                (link.spell && definition(state.cards[link.spell]).behavior?.cannotBeCountered) ||
                !chainTargetMatches(state, link, spec, item.controller, item.source, {
                  ability: item.ability,
                  targets: item.targets,
                })
              )
                continue;
              state.chain = state.chain.filter((entry) => entry.id !== link.id);
              event(state, {
                type: "countered",
                player: item.controller,
                source: item.source.id,
                card: link.spell ?? link.source.id,
                chainItemId: link.id,
              });
              if (link.spell)
                relocate(state, state.cards[link.spell], effect.destination ?? "trash");
            }
          }
        }
        for (const card of cards) {
          const link = state.chain.find((link) => link.spell === card.id);
          if (
            !conditionMetFor(card) ||
            definition(card).behavior?.cannotBeCountered ||
            (link && counterProtected(state, link.controller))
          )
            continue;
          state.chain = state.chain.filter((link) => link.spell !== card.id);
          if (link)
            event(state, {
              type: "countered",
              player: item.controller,
              source: item.source.id,
              card: card.id,
              chainItemId: link.id,
            });
          relocate(state, card, effect.destination ?? "trash");
        }
        break;
      }
      case "add": {
        const p = state.players[affectedPlayer];
        const energy = amountValue(state, resolution, effect.energy ?? 0) ?? 0;
        if (effect.unitEnergy !== undefined)
          p.unitEnergy =
            (p.unitEnergy ?? 0) + (amountValue(state, resolution, effect.unitEnergy) ?? 0);
        if (effect.showdownEnergy !== undefined)
          p.showdownEnergy =
            (p.showdownEnergy ?? 0) + (amountValue(state, resolution, effect.showdownEnergy) ?? 0);
        // An Add ability keeps its source identity even when activation sacrificed it.
        const sourceName = getGameplayCard(item.source.cardId).name;
        for (const source of board(state, affectedPlayer)) {
          for (const text of rulesTextInstances(state, source)) {
            const bonus = !source.attachedTo && text.behavior.namedAddEnergy;
            if (
              bonus &&
              bonus.name === sourceName &&
              p.points >= victoryScore(state) - bonus.withinVictory
            )
              p.energy += bonus.energy;
          }
        }
        if (effect.spellsOnly) p.spellEnergy += energy;
        else p.energy += energy;
        if (effect.power) {
          const pool = effect.spellsOnly
            ? (p.spellPower ??= {})
            : effect.gearOnly
              ? (p.gearPower ??= {})
              : effect.unitOrGearPlaysOnly
                ? (p.permanentPlayPower ??= {})
                : p.power;
          pool[effect.power] =
            (pool[effect.power] ?? 0) + (amountValue(state, resolution, effect.amount ?? 1) ?? 0);
        }
        break;
      }
      case "readyBySpendingBuff": {
        const options = cards
          .filter(
            (card) =>
              card.zone === "board" &&
              definition(card).kind === "unit" &&
              card.controller === item.controller &&
              card.buff > 0,
          )
          .map((card) => card.id);
        if (!options.length) break;
        state.prompt = {
          type: "cards",
          reason: "readyBySpendingBuff",
          player: item.controller,
          options,
          min: 0,
          max: options.length,
        };
        return;
      }
      case "spendBuff": {
        const options = (effect.to ? cards : units(state, item.controller))
          .filter((card) => card.zone === "board" && card.controller === item.controller)
          .flatMap((card) => Array<string>(card.buff).fill(card.id));
        const max =
          effect.amount === "any" ? options.length : Math.min(effect.amount, options.length);
        if (!max) break;
        state.prompt = {
          type: "cards",
          player: item.controller,
          reason: "spendBuff",
          options,
          min: effect.optional || effect.amount === "any" ? 0 : max,
          max,
          afterSpend: effect.effects,
          perBuff: effect.perBuff,
        };
        return;
      }
      case "discard": {
        if (effect.remember) rememberCards(state, resolution, effect.remember, []);
        const options = [...state.players[affectedPlayer].hand];
        const max = Math.min(effect.amount, options.length);
        if (!max) break;
        state.prompt = {
          type: "cards",
          player: affectedPlayer,
          reason: "discard",
          remember: effect.remember,
          options,
          min: max,
          max,
        };
        return;
      }
      case "copyUnit": {
        const original = recipients(state, item, effect.from)[0];
        if (!original || original.zone !== "board" || definition(original).kind !== "unit") break;
        // Copy-layer traits include earlier copies, but not buffs, damage, appended Equipment,
        // controller changes, or later-layer keyword/Might grants (Core 479.1).
        const cardId = definition(original).id;
        for (const card of cards) {
          if (card.zone !== "board" || definition(card).kind !== "unit") continue;
          copyUnitTraits(state, card, cardId);
          event(state, {
            type: "copied",
            player: item.controller,
            card: card.id,
            source: original.id,
            cardId,
          });
        }
        break;
      }
      case "token": {
        const amount = amountValue(state, resolution, effect.amount);
        if (amount === undefined || amount <= 0) break;
        // Hidden play effects also restrict the placement of units they play (811.1.d.5).
        const here =
          effect.battlefieldTarget !== undefined
            ? targetedBattlefield(state, item, effect.battlefieldTarget)
            : effect.location === "event"
              ? item.eventLocation
              : effect.location === "moveOrigin"
                ? item.movement?.origin
                : sourceLocation(state, item.source);
        const atHere =
          effect.location === "here" ||
          effect.location === "event" ||
          effect.location === "moveOrigin";
        const unitToken = getGameplayCard(effect.cardId).kind === "unit";
        const hiddenLocation =
          unitToken && (item.spell || item.source.requiresSourceOnBoard)
            ? item.source.location
            : undefined;
        if (atHere && !here) break;
        if (
          unitToken &&
          item.source.requiresSourceOnBoard &&
          (state.cards[item.source.id]?.zone !== "board" ||
            state.cards[item.source.id]?.version !== item.source.version)
        )
          break;
        // Units with optional play costs finalize after their creating effect finishes
        // (185.2.a, 354.3). Preserve linked identities for later reflexive abilities.
        if (
          unitToken &&
          (nonHandAccelerate(state, affectedPlayer) || nextUnitAccelerate(state, affectedPlayer))
        ) {
          const location =
            hiddenLocation ??
            (effect.location === "choose" ? undefined : atHere ? here! : base(affectedPlayer));
          for (let i = 0; i < amount; i++) {
            if (
              location &&
              !unitPlayAllowed(state, affectedPlayer, getGameplayCard(effect.cardId), location)
            )
              break;
            for (const tokenId of replaceUnitTokens(
              state,
              affectedPlayer,
              effect.cardId,
              location,
            )) {
              const card = createInstance(state, tokenId, affectedPlayer, "chain");
              queuePlay(state, card, affectedPlayer, {
                location,
                tokenEntry: { ready: effect.ready, exhausted: effect.exhausted },
              });
              if (effect.remember)
                ((resolution.selections ??= {})[effect.remember] ??= []).push({
                  id: card.id,
                  version: card.version + 1,
                });
            }
          }
          break;
        }
        if (effect.location === "choose" && !hiddenLocation) {
          if (amount > 1 && !effect.singleLocation)
            resolution.remaining.unshift({ ...effect, amount: amount - 1 });
          state.prompt = {
            type: "token",
            amount: effect.singleLocation ? amount : undefined,
            remember: effect.remember,
            player: affectedPlayer,
            cardId: effect.cardId,
            ready: effect.ready,
            exhausted: effect.exhausted,
            locations: playLocations(state, affectedPlayer, getGameplayCard(effect.cardId)),
          };
          return;
        }
        for (let i = 0; i < amount; i++) {
          const location = hiddenLocation ?? (atHere ? here! : base(affectedPlayer));
          if (!unitPlayAllowed(state, affectedPlayer, getGameplayCard(effect.cardId), location))
            break;
          for (const tokenId of replaceUnitTokens(state, affectedPlayer, effect.cardId, location)) {
            const card = createInstance(state, tokenId, affectedPlayer, "banished");
            enter(state, card, location, effect.ready, undefined, false, effect.exhausted);
            if (effect.remember)
              ((resolution.selections ??= {})[effect.remember] ??= []).push({
                id: card.id,
                version: card.version,
              });
          }
        }
        break;
      }
      case "replaySpell": {
        if (!item.spell || !cards.length) break;
        const controller = cards[0].controller;
        if (effect.optional) {
          state.prompt = {
            type: "choice",
            player: controller,
            options: [
              { label: "Play this spell again", effects: [{ ...effect, optional: false }] },
              { label: "Decline", effects: [] },
            ],
          };
          return;
        }
        const firstPending = state.pendingPlays?.length ?? 0;
        queuePlay(state, state.cards[item.spell], controller, {
          cost: effect.cost,
          spellReplay: true,
          replayingResolution: true,
        });
        const pending = state.pendingPlays?.[firstPending];
        if (!pending) break;
        // Finalize before deciding whether the old spell ends. Cancellation resumes
        // its remaining instructions; successful replay creates a new incarnation.
        state.prompt = { type: "finalizePlay", player: controller, pending };
        return;
      }
      case "addChosenLegend": {
        const source = state.cards[item.source.id];
        if (source?.zone !== "board" || source.version !== item.source.version) break;
        const choices = (state.players[item.controller].additionalLegends ?? []).filter(
          (cardId) =>
            !Object.values(state.cards).some(
              (card) =>
                card.zone === "legend" &&
                card.owner === item.controller &&
                definition(card).name === getGameplayCard(cardId).name,
            ),
        );
        if (!choices.length) break;
        if (effect.cardId === undefined) {
          state.prompt = {
            type: "choice",
            player: item.controller,
            options: choices.map((cardId) => ({
              label: getGameplayCard(cardId).name,
              effects: [{ type: "addChosenLegend", cardId }],
            })),
          };
          return;
        }
        requireLegal(
          choices.includes(effect.cardId),
          "Legend is not an available registered choice",
        );
        const legend = createInstance(state, effect.cardId, item.controller, "legend");
        legend.createdBy = { id: source.id, version: source.version };
        event(state, {
          type: "legendCreated",
          player: item.controller,
          card: legend.id,
          cardId: legend.cardId,
          source: source.id,
        });
        break;
      }
      case "freeHide":
        p.freeHide = true;
        break;
      case "enterReady":
        if (effect.duration === "turn") p.enterReadyThisTurn = true;
        else p.enterReady = true;
        break;
      default: {
        const unreachable: never = effect;
        throw new Error(`Unhandled effect ${JSON.stringify(unreachable)}`);
      }
    }
    if (state.prompt) return;
  }
  refreshBoard(state);
  if (item.activatedSource || item.activatedBattlefield)
    emit(
      state,
      "useAbility",
      item.controller,
      item.activatedSource,
      item.activatedSource?.location ?? item.source.location,
      { activatedBaseEnergy: item.activatedBaseEnergy },
    );
  if (item.spell) {
    const spell = state.cards[item.spell];
    p.played++;
    const playedSpell = resolution.playedSpellSnapshot ?? spell;
    recordPlayedTags(state, playedSpell, item.controller);
    const firstPlayTrigger = state.triggers.length;
    const playBatch = new Set<string>();
    emit(
      state,
      "play",
      item.controller,
      { ...playedSpell, controller: item.controller },
      undefined,
      {
        batchSeen: playBatch,
        additionalCostPaid: item.additionalCostPaid,
        spellPayment: item.spellPayment,
      },
    );
    const playTriggers = state.triggers.slice(firstPlayTrigger);
    emitAfterPlay(state, spell, item.afterPlay, playBatch);
    if (spell.zone === "chain" && spell.version === item.source.version) {
      relocate(state, spell, "trash", undefined, "resolutionComplete");
      // Reflexive abilities can refer to the spell in the trash after it resolves.
      // Bind that exact incarnation, never a later return to the same zone.
      for (const trigger of state.triggers)
        if (trigger.source.id === spell.id && trigger.source.version === item.source.version)
          trigger.source.afterEvent = { zone: spell.zone, version: spell.version };
    }
    // "When you play" observers resolve after the completed spell leaves the chain.
    // Remember that exact result, including departure replacements and own instructions.
    for (const trigger of playTriggers)
      trigger.source.eventSubjectAfterEvent = {
        id: spell.id,
        version: resolution.playedSpellSnapshot ? item.source.version : spell.version,
        zone: spell.zone,
      };
  }
  state.resolution = resolution.parent;
  state.prompt = resolution.parentPrompt;
  refreshBoard(state);
  // Add abilities interrupt a resolving parent; cleanup waits for that parent (321, 430.2).
  if (resolution.parent) {
    if (resolution.damageSources)
      resolution.parent.damageSources = {
        ...resolution.parent.damageSources,
        ...resolution.damageSources,
      };
    return;
  }
  if (resolution.deferCleanup) return;
  const killed = cleanup(state, resolution.damageSources);
  const killBatch = new Set<string>();
  for (const watcher of resolution.onKill ?? []) {
    const credited = watcher.subjects.filter(
      (ref) =>
        killed.some((card) => card.id === ref.id && card.version === ref.version) &&
        resolution.damageSources?.[`${ref.id}:${ref.version}`]?.sources.some(
          (source) => source.id === watcher.source.id && source.version === watcher.source.version,
        ),
    );
    const count = watcher.each ? credited.length : Math.min(1, credited.length);
    for (let i = 0; i < count; i++)
      state.triggers.push({
        order: state.nextId,
        id: `trigger:${state.nextId++}`,
        controller: item.controller,
        source: { ...item.source, live: false },
        ability: watcher.ability,
        batch: triggerBatchId(state, killBatch),
      });
  }
}
function recordPlayedTags(state: GameState, card: CardInstance, player = card.controller): void {
  const history = (state.players[player].playedTags ??= []);
  for (const tag of tags(state, card)) if (!history.includes(tag)) history.push(tag);
}

/** Preserve the location chosen while finalizing, before entry replacements apply. */
export function recordPermanentFinalization(
  state: GameState,
  card: CardInstance,
  location: Location,
): void {
  if (
    (hasCardKind(definition(card), "unit") || hasCardKind(definition(card), "gear")) &&
    state.battlefields.some((field) => field.id === location)
  ) {
    const history = (state.players[card.controller].unitOrGearFinalizationLocations ??= []);
    if (!history.includes(location)) history.push(location);
  }
}
function readyEntryAuras(state: GameState, card: CardInstance, location: Location) {
  const readyAura = board(state, card.controller).some(
    (ally) =>
      !ally.attachedTo &&
      (rulesTextInstances(state, ally).some(
        (text) =>
          text.behavior.friendlyUnitsEnterReadyAtControlledBattlefields &&
          state.battlefields.some(
            (field) => field.id === location && field.controller === card.controller,
          ),
      ) ||
        definition(ally).behavior?.passive === "friendlyEnterReady" ||
        definition(ally).behavior?.xpBonuses?.some(
          (bonus) =>
            bonus.friendlyUnitsEnterReady &&
            (state.players[ally.controller].xp ?? 0) >= bonus.minimum,
        )),
  );
  const otherUnitsEnterReady = board(state).some(
    (source) =>
      source.id !== card.id &&
      !source.attachedTo &&
      rulesTextInstances(state, source).some((text) => text.behavior.otherUnitsEnterReady),
  );
  const tokensEnterReady =
    definition(card).token &&
    board(state, card.controller).some(
      (ally) =>
        !ally.attachedTo && definition(ally).behavior?.passive === "friendlyTokensEnterReady",
    );
  return { units: readyAura || otherUnitsEnterReady, tokens: tokensEnterReady };
}

function chooseReadyEntry(state: GameState, card: CardInstance) {
  return (
    !!definition(card).behavior?.optionalReadyEntry &&
    replacementDecision(state, {
      type: "cards",
      reason: "readyEntry",
      player: card.controller,
      options: [card.id],
      min: 0,
      max: 1,
    }).cards.length > 0
  );
}

function printedReadyEntry(state: GameState, card: CardInstance, location: Location) {
  const behavior = definition(card).behavior!;
  return (
    behavior.entersReady ||
    (behavior.entersReadyIf &&
      conditionMet(state, behavior.entersReadyIf, card.controller, card, location))
  );
}

export function createPermanentAt(
  state: GameState,
  player: PlayerId,
  cardId: string,
  location: Location,
  ready: boolean | undefined,
  source: string,
  duration?: CardInstance["creationDuration"],
): void {
  const card = createInstance(state, cardId, player, "board");
  card.creationDuration = duration;
  card.location = location;
  entryCounters(state, card);
  const auras = readyEntryAuras(state, card, location);
  const def = definition(card);
  const readyEntry = chooseReadyEntry(state, card);
  if (readyEntry && def.behavior?.optionalReadyEntry?.cannotMoveThisTurn)
    card.cannotMoveThisTurn = true;
  card.ready =
    auras.tokens ||
    (def.kind === "unit"
      ? !!(
          ready ||
          readyEntry ||
          printedReadyEntry(state, card, location) ||
          auras.units ||
          state.players[player].enterReadyThisTurn
        )
      : (ready ?? !def.behavior?.entersExhausted));
  event(state, {
    type: def.kind === "unit" ? "unitCreated" : "gearCreated",
    player,
    card: card.id,
    cardId,
    location,
    source,
  });
  // Enter triggers also apply to created permanents. Do not count those as plays.
  emit(state, "createPermanent", player, card, location);
}

export function enter(
  state: GameState,
  card: CardInstance,
  location: Location,
  accelerate = false,
  fromHidden?: Location,
  additionalCostPaid = false,
  exhausted = false,
  chosenTag?: string,
  playedFrom?: Zone,
  shownOff?: CardInstance["shownOff"],
  paidCardEnergy?: Record<string, number>,
): TriggerBatch {
  const behavior = definition(card).behavior!;
  const readyEntry = chooseReadyEntry(state, card);
  // Direct token plays have no reducer finalization; queued/card plays already recorded it.
  if (playedFrom === undefined) recordPermanentFinalization(state, card, location);
  const entryAuras = readyEntryAuras(state, card, location);
  const entryBattlefield = behavior.unitEntryBattlefield;
  if (
    entryBattlefield &&
    !state.battlefields.some(
      (field) => getGameplayCard(field.cardId).name === getGameplayCard(entryBattlefield).name,
    )
  ) {
    let index = state.battlefields.length;
    while (state.battlefields.some((field) => field.id === `battlefield:${index}`)) index++;
    location = `battlefield:${index}`;
    state.battlefields.push({
      id: location,
      cardId: entryBattlefield,
      owner: card.controller,
    });
    event(state, {
      type: "battlefieldCreated",
      player: card.controller,
      cardId: entryBattlefield,
      location,
      source: card.id,
    });
  }
  if (
    (hasCardKind(definition(card), "unit") || hasCardKind(definition(card), "gear")) &&
    state.battlefields.some((field) => field.id === location)
  )
    state.players[card.controller].unitOrGearPlayedToBattlefield = true;
  relocate(state, card, "board", location);
  entryCounters(state, card);
  if (readyEntry && behavior.optionalReadyEntry?.cannotMoveThisTurn) card.cannotMoveThisTurn = true;
  if (hasCardKind(definition(card), "unit")) {
    const benefits = state.players[card.controller].nextUnitPlays ?? [];
    for (const benefit of benefits) {
      if (benefit.trigger) (card.grantedTriggers ??= []).push(structuredClone(benefit.trigger));
      if (benefit.accelerate)
        (card.persistentGranted ??= {}).accelerate = (card.persistentGranted?.accelerate ?? 0) + 1;
    }
    state.players[card.controller].nextUnitPlays = undefined;
  }
  card.shownOff = shownOff;
  card.playPaidCardEnergy = paidCardEnergy;
  card.chosenTag = chosenTag;
  if (chosenTag && behavior.chooseTag?.gain) card.addedTags = [chosenTag];
  card.fromHidden = fromHidden;
  card.playedFrom = playedFrom;
  card.ready =
    definition(card).kind === "unit"
      ? !!(
          accelerate ||
          readyEntry ||
          printedReadyEntry(state, card, location) ||
          (additionalCostPaid && behavior.additionalCost?.entersReady) ||
          entryAuras.units ||
          state.players[card.controller].enterReady ||
          state.players[card.controller].enterReadyThisTurn
        )
      : !behavior.entersExhausted;
  // Units already default to exhausted. An explicit exhausted-entry instruction
  // does not defeat a replacement that makes the unit enter ready (369.3, 370.1).
  if (exhausted && definition(card).kind !== "unit") card.ready = false;
  // Entry replacement, including tokens explicitly played exhausted; this is not a ready event.
  if (entryAuras.tokens) card.ready = true;
  if (definition(card).kind === "unit") state.players[card.controller].enterReady = false;
  recordPlayedTags(state, card);
  if (hasCardKind(definition(card), "gear") && !definition(card).token)
    state.players[card.controller].nonTokenGearPlayedThisTurn =
      (state.players[card.controller].nonTokenGearPlayedThisTurn ?? 0) + 1;
  event(state, {
    type: "played",
    card: card.id,
    player: card.controller,
    location,
    arrival: {
      damage: card.damage,
      buff: card.buff,
      ready: card.ready,
      stunned: card.stunned,
      might: definition(card).kind === "unit" ? might(state, card) : undefined,
      empowered: card.empowermentCount ?? 0,
    },
  });
  const playBatch = new Set<string>();
  emit(state, "play", card.controller, card, location, {
    batchSeen: playBatch,
    additionalCostPaid,
  });
  for (let i = 0; i < keyword(state, card, "vision"); i++)
    state.triggers.push({
      batch: triggerBatchId(state, playBatch),
      order: state.nextId,
      id: `trigger:${state.nextId++}`,
      controller: card.controller,
      source: sourceOf(card),
      ability: { effects: [{ type: "predict" }] },
    });
  return playBatch;
}
