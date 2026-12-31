import { matchesFirstClashPlay } from "./state.ts";
import { targetChange } from "./target-changes.ts";
import { constructedName } from "./constructed.ts";
import { affiliationsOf, matchesAffiliation } from "@tcg/alpha-clash-types";
import type { AcAttachCounterPayment } from "@tcg/alpha-clash-types";
import { continueTriggerOrdering } from "./trigger-order.ts";
import { declareTriggerTargets } from "./trigger-targets.ts";
import { collectChosenSelectorEntries } from "./target-declarations.ts";
import { applyNextReductions, matchesNextReduction } from "./next-cost-reductions.ts";
import type {
  AcAttachOption,
  AcAbility,
  AcResourceCost,
  AcAbilityCost,
  AcAffiliation,
  AcCardType,
  AcColor,
  AcEffect,
  AcEffectAmount,
  AcKeyword,
  AcStatModAmount,
  AcTarget,
  AcZone,
} from "@tcg/alpha-clash-types";
import {
  opponentOf,
  type AcResourcePayment,
  type EffectContext,
  type MatchState,
  type PendingChoice,
  type PlayerId,
  type RuntimeCard,
  type TriggerEvent,
} from "./types.ts";
import {
  abilitiesOf,
  abilitySuppressionMod,
  canLoseAbilities,
  keywordGainProhibited,
  keywordGainProhibitionSnapshot,
  refreshKeywordGainProhibitions,
  activeStaticAbilities,
  setsResourcesFaceDown,
  isClashDefender,
  isAttackProhibitedByEffect,
  conditionMet,
  conditionSpecifiesZone,
  isContenderLockedOut,
  hasAffiliationForEffect,
  isSuppressed,
  isPortalSuppressed,
  loseGame,
  initialAttack,
  clashStatIncreasesPrevented,
  drawCards,
  effectiveAttack,
  effectiveDefense,
  effectiveKeywords,
  getContender,
  createToken,
  exclusiveNameConflict,
  canEnterResource,
  shuffleInPlace,
  definitionForObject,
  detachCard,
  graftsOn,
  hasGraft,
  hasPlanet,
  detachAttachedCards,
  getDefinition,
  grantedTriggerAbilities,
  isDamagePrevented,
  isInPlayZone,
  isNumberedKeyword,
  keywordValue,
  logMove,
  moveCardToZone,
  oncePerTurnObjectKey,
  sendCardsToOblivionSimultaneously,
  canSendToOblivion,
  banishesOnDeparture,
  cannotLeavePlay,
  matchesSubtypes,
  isTrapBeingActivated,
  isCardBeingPlayed,
  initialResourceCost,
  specificResourceCost,
  temperLimit,
  targetingCost,
  wrathCostBonus,
  runtimeMatchesTypes,
  isAttachedEmpowerment,
  matchesCounterRequirements,
  hasWeaponAttachments,
  runtimeMatchesSubtypes,
  canAddWeaponAttachment,
  random,
} from "./state.ts";
import { matchesCharacterName } from "./character-names.ts";
import {
  canPayCost,
  payCost,
  payCostWithColors,
  canPayAttachCost,
  declaredResourceCost,
  payAttachCost,
} from "./resources.ts";
import { beginActionCopy } from "./action-copies.ts";

function controllerFor(
  sourceController: PlayerId,
  controller: "friendly" | "opponent" | "any" | "eventSource",
): PlayerId | "any" {
  if (controller === "friendly") return sourceController;
  if (controller === "opponent") return opponentOf(sourceController);
  // "eventSource" needs the effect context; selectors that cannot resolve
  // it fall back to "any" here, and playerIdsFor handles the real lookup.
  return "any";
}

/** 607.3: the return is a second one-shot effect, with no Standby or response window. */
export function resolveZoneReturns(
  state: MatchState,
  untilId: string,
  untilObjectVersion: number,
): void {
  const returning = state.pendingZoneReturns.filter(
    (entry) => entry.untilId === untilId && entry.untilObjectVersion === untilObjectVersion,
  );
  state.pendingZoneReturns = state.pendingZoneReturns.filter((entry) => !returning.includes(entry));
  for (const entry of returning) {
    const card = state.cards[entry.cardId];
    if (
      !card ||
      card.isToken ||
      card.zone !== "banished" ||
      (card.objectVersion ?? 0) !== entry.objectVersion
    )
      continue;
    if (
      isMoveGuarded(
        state,
        card.instanceId,
        entry.effectController,
        entry.previousZone,
        card.controller,
      )
    )
      continue;
    moveCardToZone(state, card.instanceId, entry.previousZone, entry.effectController);
    card.ready = entry.previousZone !== "resource";
    card.faceDown = false;
    card.enteredPlayOnTurn = state.turnNumber;
    if (
      entry.previousZone === "clash" &&
      getDefinition(state, card.instanceId).cardType === "clash"
    )
      state.clashEnteredThisTurn[card.controller] += 1;
    logMove(state, {
      type: "effect.returnFromTemporaryBanish",
      public: true,
      message: `${getDefinition(state, card.instanceId).name} returns from the Banished Zone ready.`,
    });
    fireTriggers(
      state,
      { event: "enterPlay", sourceId: card.instanceId, fromZone: "banished" },
      { state, playerId: card.controller, sourceId: card.instanceId },
    );
  }
}

/** Rule 704.16 - Safeguard blocks targeting by effects the opponent controls. */
/**
 * Rule 115 - "can't be sent to Oblivion / returned to hand by card effects":
 * an active moveGuard static covering the card blocks effect-driven zone
 * moves. Damage and state-based actions aren't card effects.
 */
export function isMoveGuarded(
  state: MatchState,
  cardId: string,
  effectController: PlayerId,
  requestedDestination?: AcZone,
  destinationController = effectController,
): boolean {
  const card = state.cards[cardId];
  if (!card) return false;
  if (isAttachedEmpowerment(state, card)) return true;
  const destination = requestedDestination ?? "oblivion";
  if (
    !["clash", "accessory", "resource", "clashground", "contender"].includes(destination) &&
    cannotLeavePlay(state, card)
  )
    return true;
  if (requestedDestination === undefined && !canSendToOblivion(state, cardId)) return true;
  const definition = getDefinition(state, cardId);
  // 704.10b: moving a pending permanent away cannot prevent its entry.
  const wouldEnterPlay =
    definition.cardType === "clash" ||
    definition.cardType === "clashground" ||
    (definition.cardType === "accessory" && definition.subtype !== "trap");
  if (
    isCardBeingPlayed(state, cardId) &&
    wouldEnterPlay &&
    !(["clash", "accessory", "clashground"] as readonly AcZone[]).includes(destination) &&
    effectiveKeywords(state, cardId).includes("irrefutable")
  )
    return true;
  if (destination === "resource" && !canEnterResource(state, cardId, destinationController))
    return true;
  if (
    ["clash", "accessory", "clashground"].includes(destination) &&
    definition.cardType === "accessory" &&
    (definition.onlyEnterFromHand || definition.cannotPutIntoPlay)
  )
    return true;
  if (destination === "clash" && definition.cardType === "clash" && definition.cannotPutIntoPlay)
    return true;
  // 704.7d/f: the receiving controller's same-name permanent prevents entry.
  if (
    (destination === "clash" || destination === "accessory" || destination === "clashground") &&
    exclusiveNameConflict(state, definition, destinationController, cardId)
  )
    return true;
  for (const view of activeStaticAbilities(state)) {
    const guard = view.ability.kind === "static" ? view.ability.moveGuard : undefined;
    if (
      !guard ||
      (guard.destinations && !guard.destinations.includes(destination)) ||
      (guard.ownerHandOnly && destination === "hand" && card.owner !== view.source.controller) ||
      (guard.opponentsOnly && effectController === view.source.controller)
    )
      continue;
    // Protection is one-way: the guard only helps its own controller's side.
    if (view.source.controller !== card.controller) continue;
    if (
      resolveEffectTargets(state, guard.target, {
        state,
        playerId: view.source.controller,
        sourceId: view.source.instanceId,
      }).includes(cardId)
    ) {
      return true;
    }
    void effectController;
  }
  return false;
}

/** Effect-driven readying differs from the Ready Step and from entering ready. */
function readyByEffect(ctx: EffectContext, card: RuntimeCard) {
  if (card.ready) return;
  card.ready = true;
  const { state } = ctx;
  if (card.zone !== "clash" || getDefinition(state, card.instanceId).cardType !== "clash") return;
  const history = (state.readiedClashesThisTurn ??= {});
  const player = ctx.resolvedController ?? ctx.playerId;
  (history[player] ??= {})[card.instanceId + "@" + (card.objectVersion ?? 0)] = true;
  fireTriggers(
    state,
    { event: "hostReadied", sourceId: card.instanceId, eventCardId: card.instanceId },
    ctx,
  );
}

function blockedBySafeguard(
  state: MatchState,
  candidate: RuntimeCard,
  effectController: PlayerId,
  ignoreSafeguard = false,
  sourceId?: string,
): boolean {
  if (
    !ignoreSafeguard &&
    candidate.controller !== effectController &&
    effectiveKeywords(state, candidate.instanceId).includes("safeguard")
  )
    return true;
  return activeStaticAbilities(state).some((view) => {
    const guard = view.ability.targetGuard;
    if (!guard || (guard.opponentsOnly && view.source.controller === effectController))
      return false;
    if (guard.friendlyClashBuffsOnly || guard.clashBuffsOnly) {
      const source = sourceId && state.cards[sourceId] ? getDefinition(state, sourceId) : undefined;
      if (
        (guard.friendlyClashBuffsOnly && view.source.controller !== effectController) ||
        source?.cardType !== "action" ||
        source.subtype !== "clash-buff"
      )
        return false;
    }
    return resolveEffectTargets(state, guard.target, {
      state,
      playerId: view.source.controller,
      sourceId: view.source.instanceId,
    }).includes(candidate.instanceId);
  });
}

function canTargetInPlay(target: AcTarget): boolean {
  if (target.type === "declared") return canTargetInPlay(target.selector);
  if (target.type === "contender" || target.type === "contenderOrClash") return true;
  return (
    target.type === "card" &&
    (!target.zones ||
      target.zones.some((zone) =>
        ["clash", "contender", "accessory", "clashground", "resource"].includes(zone),
      ))
  );
}

export function matchesCardSelector(
  state: MatchState,
  spec: Extract<AcTarget, { type: "card" }>,
  candidate: RuntimeCard,
  sourceController: PlayerId,
  eventCardController?: PlayerId,
  sourceId?: string,
): boolean {
  if (candidate.tokenLeftPlay || candidate.copyCeased || candidate.copyProposed) return false;
  const controller =
    spec.controller === "active"
      ? state.activePlayer
      : controllerFor(sourceController, spec.controller ?? "any");
  if (controller !== "any" && candidate.controller !== controller) return false;
  if (spec.zones && !spec.zones.includes(candidate.zone)) return false;
  if (
    spec.attackingOrObstructing &&
    state.clash?.attackerId !== candidate.instanceId &&
    !state.clash?.obstructors.includes(candidate.instanceId)
  )
    return false;
  if (spec.faceDown !== undefined && candidate.faceDown !== spec.faceDown) return false;
  if (spec.topOfOblivion && candidate.instanceId !== state.oblivionOrder[candidate.owner][0])
    return false;
  if (spec.canEnterOwnerResource && !canEnterResource(state, candidate.instanceId, candidate.owner))
    return false;
  if (
    spec.hasVictoryAbility &&
    !activeReplayAbilities(state, candidate.instanceId, "victory").length
  )
    return false;
  if (!matchesCounterRequirements(candidate, spec)) return false;
  if (
    spec.attacking !== undefined &&
    (state.clash?.attackerId === candidate.instanceId) !== spec.attacking
  )
    return false;
  if (
    spec.beingAttacked !== undefined &&
    (state.clash?.targetId === candidate.instanceId) !== spec.beingAttacked
  )
    return false;
  if (
    spec.defending !== undefined &&
    isClashDefender(state, candidate.instanceId) !== spec.defending
  )
    return false;
  if (
    spec.attackingOrDefending &&
    state.clash?.attackerId !== candidate.instanceId &&
    !isClashDefender(state, candidate.instanceId)
  )
    return false;
  if (!matchesFirstClashPlay(state, candidate, spec.firstClashPlayed)) return false;
  // FAC ST3-004, ST3-005 and AC4-141. A host must be legal at declaration as well as on resolution.
  if (
    spec.canHostSourceWeapon &&
    (!sourceId ||
      !canAttachByEffect(sourceId, candidate.instanceId, {
        state,
        playerId: sourceController,
        sourceId,
      }))
  )
    return false;
  if (spec.unattached && candidate.attachedTo !== undefined) return false;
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
      !(spec.attachedTo.type === "card"
        ? matchesCardSelector(state, spec.attachedTo, host, sourceController, undefined, sourceId)
        : host.instanceId ===
          (spec.attachedTo.type === "self"
            ? (state.cards[sourceId ?? ""]?.attachedTo ?? sourceId)
            : sourceId))
    )
      return false;
  }
  if (
    spec.excludeOwnTokenWeapon &&
    Object.values(state.cards).some(
      (card) =>
        card.attachedTo === candidate.instanceId &&
        card.controller === sourceController &&
        card.isToken &&
        isInPlayZone(card) &&
        getDefinition(state, card.instanceId).name === spec.excludeOwnTokenWeapon,
    )
  )
    return false;
  if (!hasWeaponAttachments(state, candidate.instanceId, spec)) return false;
  if (spec.hasGraftedWeapon && !graftsOn(state, candidate.instanceId).length) return false;
  if (spec.hasAttachedWeapon || spec.hasNonTokenWeapon || spec.hasTokenWeapon) {
    const attachedWeapon = Object.values(state.cards).some((attached) => {
      if (
        attached.attachedTo !== candidate.instanceId ||
        !isInPlayZone(attached) ||
        (spec.hasNonTokenWeapon && attached.isToken) ||
        (spec.hasTokenWeapon && !attached.isToken)
      )
        return false;
      const definition = getDefinition(state, attached.instanceId);
      return (
        definition.cardType === "accessory" &&
        (definition.subtype === "weapon" || definition.subtype === "contender-weapon")
      );
    });
    if (!attachedWeapon) return false;
  }
  if (spec.enteredPlayThisTurn && candidate.enteredPlayOnTurn !== state.turnNumber) return false;
  if (spec.status === "ready" && !candidate.ready) return false;
  if (spec.status === "engaged" && candidate.ready) return false;
  if (spec.exhausted !== undefined && !!candidate.exhausted !== spec.exhausted) return false;
  if (
    spec.attackLessThanSource &&
    (!sourceId || effectiveAttack(state, candidate.instanceId) >= effectiveAttack(state, sourceId))
  )
    return false;
  if (
    spec.defeatedInClashThisTurn &&
    (candidate.zone !== "oblivion" || candidate.defeatedInClashOnTurn !== state.turnNumber)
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
  const definition = getDefinition(state, candidate.instanceId);
  if (
    spec.attackAtLeast !== undefined &&
    effectiveAttack(state, candidate.instanceId) < spec.attackAtLeast
  ) {
    return false;
  }
  if (spec.attackAtMostSourceHost) {
    const host = sourceId && state.cards[sourceId]?.attachedTo;
    if (!host || effectiveAttack(state, candidate.instanceId) > effectiveAttack(state, host))
      return false;
  }
  if (
    spec.attackAtMost !== undefined &&
    effectiveAttack(state, candidate.instanceId) > spec.attackAtMost
  ) {
    return false;
  }
  if (spec.initialAttackAtMostFriendlyAccessories) {
    const total = Object.values(state.cards).filter(
      (card) =>
        card.controller === sourceController &&
        (card.zone === "accessory" || card.zone === "clash") &&
        getDefinition(state, card.instanceId).cardType === "accessory",
    ).length;
    if (initialAttack(state, candidate.instanceId) > total) return false;
  }
  if (spec.costAtMost !== undefined) {
    const cost = initialResourceCost(state, candidate.instanceId);
    if (cost > spec.costAtMost) return false;
  }
  if (
    spec.costAtMostClashDamageToOpponent &&
    initialResourceCost(state, candidate.instanceId) >
      (state.clashDamageToOpponentThisTurn?.[sourceController] ?? 0)
  )
    return false;
  if (spec.costAtMostDiminishedThisTurn) {
    const counts = state.diminishedThisTurn?.[sourceController];
    if (
      initialResourceCost(state, candidate.instanceId) >
      (counts ? counts.clash + counts.nonClash : 0)
    )
      return false;
  }
  if (
    spec.specificCostAtMostResourceCount &&
    specificResourceCost(state, candidate.instanceId) >
      Object.values(state.cards).filter(
        (card) => card.controller === sourceController && card.zone === "resource",
      ).length
  )
    return false;
  if (spec.costAtMostResourceCount !== undefined) {
    const player =
      spec.costAtMostResourceCount === "friendly" ? sourceController : opponentOf(sourceController);
    const total = Object.values(state.cards).filter(
      (card) => card.controller === player && card.zone === "resource",
    ).length;
    const cost = initialResourceCost(state, candidate.instanceId);
    if (cost > total) return false;
  }
  if (spec.costAtLeast !== undefined) {
    const cost = initialResourceCost(state, candidate.instanceId);
    if (cost < spec.costAtLeast) return false;
  }
  // "Clash cards they control": the candidate must belong to the controller
  // of the event's card ("that player", rule 603 event context).
  if (spec.controllerOfEventCard) {
    if (eventCardController === undefined || candidate.controller !== eventCardController) {
      return false;
    }
  }
  // "For each card attached to your Contender": the candidate must be
  // attached to the source controller's Contender.
  if (spec.attachedToContender) {
    const contenderCard = state.cards[state.players[sourceController].contenderId];
    if (!contenderCard || candidate.attachedTo !== contenderCard.instanceId) return false;
  }
  // Faction symbols ("[Sentinel Symbol] Clash cards"): the candidate must
  // carry one of the required symbols.
  if (
    spec.symbols !== undefined &&
    !spec.symbols.some((symbol) => (definition.symbols ?? []).includes(symbol))
  ) {
    return false;
  }
  if (spec.cardTypes && !runtimeMatchesTypes(state, candidate, spec.cardTypes)) return false;
  if (spec.characterName !== undefined && !matchesCharacterName(definition, spec.characterName))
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
  if (spec.tokenOnly && !candidate.isToken) return false;
  if (spec.nonToken && candidate.isToken) return false;
  if (spec.nonCopy && candidate.isActionCopy) return false;
  if (
    spec.nameIncludes !== undefined &&
    !definition.name.toLowerCase().includes(spec.nameIncludes.toLowerCase())
  ) {
    return false;
  }
  if (
    spec.excludeNameIncludes !== undefined &&
    definition.name.toLowerCase().includes(spec.excludeNameIncludes.toLowerCase())
  ) {
    return false;
  }
  if (
    spec.exactNames &&
    !spec.exactNames.some((name) => name.toLowerCase() === definition.name.toLowerCase())
  )
    return false;
  if (
    spec.names !== undefined &&
    !spec.names.some((name) => definition.name.toLowerCase().includes(name.toLowerCase()))
  ) {
    return false;
  }
  if (
    spec.defenseAtMostSourceDefense &&
    (!sourceId || effectiveDefense(state, candidate.instanceId) > effectiveDefense(state, sourceId))
  )
    return false;
  if (
    spec.defenseAtMost !== undefined &&
    effectiveDefense(state, candidate.instanceId) > spec.defenseAtMost
  )
    return false;
  if (
    spec.excludeAffiliations &&
    hasAffiliationForEffect(state, candidate, sourceController, spec.excludeAffiliations)
  )
    return false;
  if (
    spec.affiliations &&
    !hasAffiliationForEffect(state, candidate, sourceController, spec.affiliations)
  )
    return false;
  if (spec.excludeSubtypes && runtimeMatchesSubtypes(state, candidate, spec.excludeSubtypes)) {
    return false;
  }
  if (spec.beingPlayed && !isCardBeingPlayed(state, candidate.instanceId)) return false;
  if (spec.activating && !isTrapBeingActivated(state, candidate.instanceId)) return false;
  if (spec.subtypes) {
    // "target Relic" and friends: only Accessory and Action cards carry
    // subtypes, so anything else fails a subtype requirement.
    if (!runtimeMatchesSubtypes(state, candidate, spec.subtypes)) return false;
  }
  if (
    spec.basicOrUnrivaled &&
    (definition.cardType !== "action" ||
      (definition.subtype !== "basic" && !definition.keywords?.includes("unrivaled")))
  )
    return false;
  if (spec.actionCanTargetInPlay) {
    if (definition.cardType !== "action") return false;
    const declaration = definition.targetDeclaration;
    if (
      !(
        declaration &&
        (canTargetInPlay(declaration.target) ||
          (declaration.finalTarget && canTargetInPlay(declaration.finalTarget)))
      ) &&
      ![definition.effects, ...(definition.modes ?? []).map((mode) => mode.effects)].some(
        (effects) =>
          collectChosenSelectorEntries(effects).some(({ target }) => canTargetInPlay(target)),
      )
    )
      return false;
  }
  if (spec.hasGraft !== undefined && hasGraft(definition) !== spec.hasGraft) return false;
  if (spec.colorless && definition.colors.length) return false;
  if (spec.colors && !spec.colors.some((color) => definition.colors.includes(color))) return false;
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
    spec.keywords &&
    !spec.keywords.some((keyword) =>
      effectiveKeywords(state, candidate.instanceId).includes(keyword),
    )
  ) {
    return false;
  }
  if (
    spec.excludeKeywords?.some((keyword) =>
      effectiveKeywords(state, candidate.instanceId).includes(keyword),
    )
  )
    return false;
  return true;
}

/**
 * Resolve an effect target selector to card instance ids. `chosen` selectors
 * require the player-supplied target (rule 113); other selectors broadcast.
 */
export function resolveEffectTargets(
  state: MatchState,
  target: AcTarget,
  ctx: EffectContext,
): string[] {
  const chosenId =
    target.type === "declared"
      ? ctx.declaredTargetIds?.[target.index]
      : "chosen" in target && target.chosen
        ? ctx.targetId
        : undefined;
  const targetIndex =
    target.type === "declared"
      ? target.index
      : chosenId && chosenId === ctx.declaredTargetIds?.[0]
        ? 0
        : undefined;
  const chosenVersion =
    targetIndex !== undefined && ctx.targetObjectVersionsByIndex?.[targetIndex] !== undefined
      ? ctx.targetObjectVersionsByIndex[targetIndex]
      : chosenId
        ? ctx.targetObjectVersions?.[chosenId]
        : undefined;
  if (
    chosenId &&
    chosenVersion !== undefined &&
    chosenVersion !== (state.cards[chosenId]?.objectVersion ?? 0)
  )
    return [];
  if (target.type === "answeredTargets") {
    return Object.entries(ctx.answeredTargets ?? {})
      .filter(
        ([id, version]) =>
          state.cards[id] &&
          (state.cards[id].objectVersion ?? 0) === version &&
          resolveEffectTargets(
            state,
            { ...target.selector, chosen: true },
            { ...ctx, targetId: id, targetObjectVersions: { [id]: version } },
          ).includes(id),
      )
      .map(([id]) => id);
  }
  if (target.type === "declared") {
    const id = ctx.declaredTargetIds?.[target.index];
    if (!id) return [];
    return resolveEffectTargets(
      state,
      { ...target.selector, chosen: true },
      { ...ctx, targetId: id, targetObjectVersionsByIndex: undefined },
    );
  }
  if (target.type === "selected")
    return (ctx.selectedCardIds ?? []).filter(
      (id, index, all) =>
        (!target.group ||
          (target.group === "first" ? index < all.length / 2 : index >= all.length / 2)) &&
        state.cards[id] &&
        !state.cards[id].tokenLeftPlay &&
        !state.cards[id].copyCeased &&
        (!target.recheckVersions ||
          ctx.targetObjectVersions?.[id] === (state.cards[id].objectVersion ?? 0)) &&
        (!target.zones || target.zones.includes(state.cards[id].zone)) &&
        (!target.selector ||
          resolveEffectTargets(
            state,
            { ...target.selector, chosen: true },
            { ...ctx, targetId: id },
          ).includes(id)),
    );
  const source = state.cards[ctx.sourceId];
  const sourceController =
    ctx.friendlyAnchor ?? ctx.resolvedController ?? source?.controller ?? ctx.playerId;
  const controllerOf = (card: RuntimeCard) =>
    card.instanceId === ctx.sourceId
      ? (ctx.resolvedController ?? card.controller)
      : card.controller;
  // Resolution-time player choices anchor "friendly"/"opponent" to the
  // answering player, who is not the source's controller.
  const controllerAnchor = ctx.friendlyAnchor ?? sourceController;
  // 400.6: an effect's source reference cannot follow a new object across zones.
  // A leaves-play trigger captures the first destination object (603.6c).
  if (
    (target.type === "self" || target.type === "source") &&
    (ctx.sourceReferenceObjectVersion ?? ctx.sourceObjectVersion) !== undefined &&
    (ctx.sourceReferenceObjectVersion ?? ctx.sourceObjectVersion) !== (source?.objectVersion ?? 0)
  )
    return [];
  if (target.type === "deckBottom")
    return playerIdsFor(ctx, target.controller).flatMap((id) => state.deckOrder[id].slice(-1));
  if (target.type === "boundContender") {
    const player = ctx.bindings?.[target.controllerBinding];
    return player === "player-one" || player === "player-two"
      ? [state.players[player].contenderId]
      : [];
  }
  if (target.type === "self") {
    return source && !source.tokenLeftPlay && !source.copyCeased
      ? [source.attachedTo ?? ctx.sourceId]
      : [];
  }
  if (target.type === "source") {
    // Strictly the source card itself, ignoring any host substitution.
    return source &&
      !source.tokenLeftPlay &&
      !source.copyCeased &&
      (!target.zones || target.zones.includes(source.zone))
      ? [ctx.sourceId]
      : [];
  }
  if (target.type === "eventWeapons") {
    return (ctx.eventWeaponIds ?? []).filter((id) => {
      const card = state.cards[id];
      return card !== undefined && ["clash", "accessory"].includes(card.zone);
    });
  }
  if (target.type === "capturedHost") {
    const host = ctx.sourceHostReference;
    return host &&
      state.cards[host.id] &&
      (state.cards[host.id].objectVersion ?? 0) === host.objectVersion
      ? [host.id]
      : [];
  }
  if (target.type === "eventCard") {
    const version =
      ctx.eventCardObjectVersion ??
      (ctx.eventCardId ? ctx.targetObjectVersions?.[ctx.eventCardId] : undefined);
    if (
      ctx.eventCardId &&
      version !== undefined &&
      version !== (state.cards[ctx.eventCardId]?.objectVersion ?? 0)
    )
      return [];
    if (
      target.zones &&
      (!ctx.eventCardId || !target.zones.includes(state.cards[ctx.eventCardId]?.zone))
    )
      return [];
    return ctx.eventCardId &&
      state.cards[ctx.eventCardId] &&
      !state.cards[ctx.eventCardId].tokenLeftPlay &&
      !state.cards[ctx.eventCardId].copyCeased
      ? [ctx.eventCardId]
      : [];
  }
  if (target.type === "attacking") {
    return state.clash ? [state.clash.attackerId] : [];
  }
  if (target.type === "contender") {
    const controller =
      target.controller === "active"
        ? state.activePlayer
        : target.controller === "eventSource" || target.controller === undefined
          ? "any"
          : controllerFor(ctx.friendlyAnchor ?? sourceController, target.controller);
    const players: PlayerId[] = controller === "any" ? ["player-one", "player-two"] : [controller];
    const contenders = players
      .map((playerId) => getContender(state, playerId).instanceId)
      .filter((contenderId) => {
        if (
          target.healthAboveFriendly &&
          state.players[state.cards[contenderId].controller].health <=
            state.players[sourceController].health
        )
          return false;
        if (!target.colors) return true;
        const colors = getDefinition(state, contenderId).colors;
        return target.colors.some((color) => colors.includes(color));
      });
    // Rule 113.6 - a chosen contender selector resolves against the target
    // its controller declared (bound at play time); with no legal binding a
    // chosen selector resolves empty, like any other chosen selector.
    if (target.chosen) {
      if (
        ctx.targetId &&
        contenders.includes(ctx.targetId) &&
        !blockedBySafeguard(state, state.cards[ctx.targetId], controllerAnchor, false, ctx.sourceId)
      )
        return [ctx.targetId];
      return [];
    }
    return contenders;
  }
  if (target.type === "playerCards") {
    const players = resolveEffectTargets(state, target.player, ctx);
    return resolveEffectTargets(
      state,
      { ...target.selector, controller: "any", chosen: false },
      ctx,
    ).filter((id) => players.includes(state.cards[id].controller));
  }
  if (target.type === "player") {
    if (target.controller === "eventSource") {
      // "That player": the controller of the event's source card.
      const source = ctx.eventSourceId !== undefined ? state.cards[ctx.eventSourceId] : undefined;
      return source
        ? [
            source.instanceId === ctx.sourceId
              ? (ctx.resolvedController ?? source.controller)
              : source.controller,
          ]
        : [];
    }
    const controller =
      target.controller === "active"
        ? state.activePlayer
        : controllerFor(ctx.friendlyAnchor ?? sourceController, target.controller);
    const players = controller === "any" ? ["player-one", "player-two"] : [controller];
    return target.chosen ? players.filter((id) => id === ctx.targetId) : players;
  }
  if (target.type === "bound") {
    const boundId = ctx.bindings?.[target.binding];
    return boundId &&
      state.cards[boundId] &&
      !state.cards[boundId].tokenLeftPlay &&
      !state.cards[boundId].copyCeased
      ? [boundId]
      : [];
  }
  if (target.type === "contenderOrClash") {
    // "Target Contender or Clash card": one declared target may be either
    // object (rule 113.6), filtered by controller relative to the source.
    const controller =
      target.controller === "active"
        ? state.activePlayer
        : target.controller === "eventSource" || target.controller === undefined
          ? "any"
          : controllerFor(sourceController, target.controller);
    if (target.chosen) {
      const bound = ctx.targetId ? state.cards[ctx.targetId] : undefined;
      if (!bound) return [];
      const boundDefinition = getDefinition(state, bound.instanceId);
      const isContender = boundDefinition.cardType === "contender";
      const isClash = boundDefinition.cardType === "clash";
      if (!isContender && !isClash) return [];
      if ((isContender && bound.zone !== "contender") || (isClash && bound.zone !== "clash"))
        return [];
      if (blockedBySafeguard(state, bound, sourceController, false, ctx.sourceId)) return [];
      if (controller !== "any" && controllerOf(bound) !== controller) return [];
      return [bound.instanceId];
    }
    return Object.values(state.cards)
      .filter((candidate) => {
        const definition = getDefinition(state, candidate.instanceId);
        const eligible =
          (definition.cardType === "clash" && candidate.zone === "clash") ||
          definition.cardType === "contender";
        if (!eligible) return false;
        if (controller !== "any" && controllerOf(candidate) !== controller) return false;
        return true;
      })
      .map((candidate) => candidate.instanceId);
  }
  if (target.type === "obstructors") {
    // "each Clash card obstructing it": the declared obstructors of the
    // clash in progress, filtered by controller and card type.
    const clash = state.clash;
    if (!clash) return [];
    return clash.obstructors.filter((obstructorId) => {
      const card = state.cards[obstructorId];
      if (!card) return false;
      if (target.controller !== undefined && target.controller !== "eventSource") {
        const controller =
          target.controller === "active"
            ? state.activePlayer
            : controllerFor(sourceController, target.controller);
        if (controller !== "any" && card.controller !== controller) return false;
      }
      if (target.cardTypes) {
        const definition = getDefinition(state, obstructorId);
        if (!target.cardTypes.includes(definition.cardType)) return false;
      }
      return true;
    });
  }
  // Rule 117.1a - card selectors resolve against objects that are still in
  // the zones targets can reach; a bound target that has already left play
  // must never re-resolve against its Oblivion/banished copy. Selectors that
  // name zones explicitly (a Resource Zone card, cards in Oblivion) govern
  // themselves.
  const eventControllerId =
    ctx.eventCardId !== undefined ? state.cards[ctx.eventCardId]?.controller : undefined;
  const sourceReferenceVersion = ctx.sourceReferenceObjectVersion ?? ctx.sourceObjectVersion;
  const matches = Object.values(state.cards).filter((candidate) => {
    const zoneOk = target.zones
      ? target.zones.includes(candidate.zone)
      : ["contender", "clash", "clashground", "accessory"].includes(candidate.zone);
    if (target.excludePaidResources && ctx.paidResourceIds?.includes(candidate.instanceId))
      return false;
    return (
      (!target.costComparedToX ||
        ctx.xValue === undefined ||
        (target.costComparedToX === "eq"
          ? initialResourceCost(state, candidate.instanceId) === ctx.xValue
          : initialResourceCost(state, candidate.instanceId) <= ctx.xValue)) &&
      zoneOk &&
      (!target.excludeSelf ||
        candidate.instanceId !== ctx.sourceId ||
        (sourceReferenceVersion !== undefined &&
          (candidate.objectVersion ?? 0) !== sourceReferenceVersion)) &&
      (!target.excludeSourceHost ||
        candidate.instanceId !== ctx.sourceHostReference?.id ||
        (candidate.objectVersion ?? 0) !== ctx.sourceHostReference.objectVersion) &&
      (!target.excludeBinding || candidate.instanceId !== ctx.bindings?.[target.excludeBinding]) &&
      (!target.costAtMostBinding ||
        (ctx.bindings?.[target.costAtMostBinding] !== undefined &&
          initialResourceCost(state, candidate.instanceId) <=
            initialResourceCost(state, ctx.bindings[target.costAtMostBinding]))) &&
      matchesCardSelector(
        state,
        target,
        ctx.resolvedController && candidate.instanceId === ctx.sourceId
          ? { ...candidate, controller: ctx.resolvedController }
          : candidate,
        ctx.friendlyAnchor ?? sourceController,
        eventControllerId,
        ctx.sourceId,
      )
    );
  });
  if (target.chosen) {
    if (
      ctx.targetId &&
      matches.some((card) => card.instanceId === ctx.targetId) &&
      !blockedBySafeguard(state, state.cards[ctx.targetId], controllerAnchor, false, ctx.sourceId)
    ) {
      return [ctx.targetId];
    }
    return [];
  }
  if (target.limit !== undefined) {
    return matches.slice(0, target.limit).map((card) => card.instanceId);
  }
  return matches.map((card) => card.instanceId);
}

/** Printed attach pips after active static and one-use reductions. */
export function effectiveAttachmentCost(
  state: MatchState,
  weaponId: string,
  playerId: PlayerId,
  includeNext = true,
  option: AcAttachOption = "main",
): Readonly<Partial<Record<AcColor, number>>> {
  const definition = getDefinition(state, weaponId);
  if (definition.cardType !== "accessory" || !definition.attachCost) return {};
  const special = definition.conditionalAttachCost;
  const selected =
    option === "alternate"
      ? definition.alternateAttachCost
      : (special?.pips ?? definition.attachCost);
  if (!selected) throw new Error("Missing attach cost option " + option);
  const pips: Partial<Record<AcColor, number>> = { ...selected };
  if (state.portalOpen && special?.portalDiscount) {
    const color = special.portalDiscount;
    pips[color] = Math.max(0, (pips[color] ?? 0) - 1);
  }
  if (special?.perVictoryTrigger) {
    const { color, amount } = special.perVictoryTrigger;
    pips[color] = Math.max(
      0,
      (pips[color] ?? 0) - amount * (state.victoryTriggersThisTurn?.[playerId] ?? 0),
    );
  }
  if (special?.reduction) {
    const reduction = special.reduction;
    const ids = resolveEffectTargets(state, reduction.target, {
      state,
      playerId,
      sourceId: weaponId,
    });
    const count = reduction.distinctNames
      ? new Set(ids.map((id) => constructedName(getDefinition(state, id).name))).size
      : ids.reduce(
          (sum, id) =>
            sum + (reduction.counter ? (state.cards[id].counters[reduction.counter] ?? 0) : 1),
          0,
        );
    for (const color of ["white", "blue", "black", "red", "green"] as const) {
      if (pips[color] && (reduction.color === "each" || reduction.color === color))
        pips[color] = Math.max(0, pips[color] - count * (reduction.times ?? 1));
    }
  }
  for (const view of activeStaticAbilities(state)) {
    const reduction = view.ability.attachCostReduction;
    if (!reduction || (!reduction.target && view.source.controller !== playerId)) continue;
    const matching = reduction.target
      ? resolveEffectTargets(state, reduction.target, {
          state,
          playerId,
          sourceId: view.source.instanceId,
        })
      : Object.values(state.cards)
          .filter((card) => card.controller === playerId && isInPlayZone(card))
          .map((card) => card.instanceId);
    if (!matching.includes(weaponId)) continue;
    const color = reduction.color ?? "white";
    pips[color] = Math.max(0, (pips[color] ?? 0) - reduction.amount);
  }
  const next = includeNext ? state.nextAttachReduction[playerId] : undefined;
  if (next)
    for (const color of ["white", "blue", "black", "red", "green"] as const)
      pips[color] = Math.max(0, (pips[color] ?? 0) - (next[color] ?? 0));
  return pips;
}

// Each alternative is a complete price. Never combine one pip from each.
// Re-evaluate the prices on resolution, including Bounty and Conquer.
export function sameBanishPayment(a?: readonly string[], b?: readonly string[]) {
  if (!a || !b) return a === b;
  return a.length === b.length && a.every((id) => b.includes(id));
}
export function sameAttachPayment(a?: AcAttachCounterPayment, b?: AcAttachCounterPayment) {
  if (!a || !b) return a === b;
  if (a.cardId !== b.cardId || a.counters.length !== b.counters.length) return false;
  const names = [...b.counters].sort();
  return [...a.counters].sort().every((name, i) => name === names[i]);
}

/** Select a multiset from one permanent. Do not iterate over the number of
 * spare counters or offer the same multiset in multiple orders (119.1). */
function counterPayments(
  state: MatchState,
  playerId: PlayerId,
  cap: number,
  temperWeapon?: string,
): AcAttachCounterPayment[] {
  const options: AcAttachCounterPayment[] = [];
  if (!cap) return options;
  for (const card of Object.values(state.cards)) {
    if (!isInPlayZone(card) || card.controller !== playerId) continue;
    const entries = Object.entries(card.counters).filter(([, n]) => n > 0);
    const visit = (index: number, selected: string[]) => {
      for (let i = index; i < entries.length; i++) {
        const [name, n] = entries[i];
        const available = n - Number(card.instanceId === temperWeapon && name === "temper");
        const counters = [...selected];
        for (let j = 0; j < available && counters.length < cap; j++) {
          counters.push(name);
          options.push({ cardId: card.instanceId, counters: [...counters] });
          if (counters.length < cap) visit(i + 1, counters);
        }
      }
    };
    visit(0, []);
  }
  return options;
}

type AttachmentPayment = {
  loseHealth?: number;
  diminishForAttach?: number;
  sendForAttachId?: string;
  banishForAttachIds?: readonly string[];
};
function requiredAttachmentPayments(
  state: MatchState,
  weaponId: string,
  playerId: PlayerId,
): AttachmentPayment[] {
  const definition = getDefinition(state, weaponId);
  if (definition.cardType !== "accessory") return [];
  const cost = definition.conditionalAttachCost?.requiredPayment;
  if (!cost) return [{}];
  if (cost.kind === "send") {
    if (
      cost.oncePerTurn &&
      state.oncePerTurnUsed[oncePerTurnObjectKey(state.cards[weaponId], "attach")]
    )
      return [];
    return resolveEffectTargets(state, cost.target, { state, playerId, sourceId: weaponId })
      .filter((id) => canSendToOblivion(state, id) && !banishesOnDeparture(state, id))
      .map((sendForAttachId) => ({ sendForAttachId }));
  }
  const eligible = Object.values(state.cards).filter(
    (card) =>
      card.zone === "oblivion" &&
      card.owner === playerId &&
      !card.tokenLeftPlay &&
      !card.copyCeased &&
      !isMoveGuarded(state, card.instanceId, playerId, "banished"),
  );
  const names = eligible.map((card) => constructedName(getDefinition(state, card.instanceId).name));
  const result: AttachmentPayment[] = [];
  for (const [i, first] of eligible.entries())
    for (let j = i + 1; j < eligible.length; j++) {
      if (names[i] === names[j]) continue;
      result.push({
        loseHealth: cost.loseHealth,
        banishForAttachIds: [first.instanceId, eligible[j].instanceId],
      });
    }
  return result;
}
export function attachmentPrices(
  state: MatchState,
  weaponId: string,
  playerId: PlayerId,
  includeNext = true,
) {
  const definition = getDefinition(state, weaponId);
  if (definition.cardType !== "accessory" || !definition.attachCost || definition.effectAttachOnly)
    return [];
  const options: AcAttachOption[] = definition.alternateAttachCost
    ? ["main", "alternate"]
    : ["main"];
  const tempered =
    includeNext &&
    (state.cards[weaponId].counters.temper ?? 0) > 0 &&
    !isSuppressed(state, weaponId);
  return options.flatMap((option) => {
    const pips = effectiveAttachmentCost(state, weaponId, playerId, includeNext, option);
    const variants: { spendTemper?: AcColor; spendTemperCount?: number }[] = [{}];
    if (tempered) {
      const available = state.cards[weaponId].counters.temper;
      for (const color of ["black", "red", "white", "blue", "green"] as const) {
        if (!(pips[color] ?? 0)) continue;
        variants.push({ spendTemper: color });
        for (let count = 2; count <= available; count++)
          variants.push({ spendTemper: color, spendTemperCount: count });
      }
    }
    return variants.flatMap(({ spendTemper, spendTemperCount }) => {
      const base = spendTemper
        ? {
            ...pips,
            [spendTemper]: Math.max(0, (pips[spendTemper] ?? 0) - (spendTemperCount ?? 1)),
          }
        : pips;
      const color =
        includeNext && !isSuppressed(state, weaponId)
          ? definition.conditionalAttachCost?.removeCountersFor
          : undefined;
      const options: (AcAttachCounterPayment | undefined)[] = [undefined];
      if (color)
        options.push(
          ...counterPayments(state, playerId, base[color] ?? 0, spendTemper ? weaponId : undefined),
        );
      return options.flatMap((spendCounters) => {
        const price =
          spendCounters && color
            ? { ...base, [color]: (base[color] ?? 0) - spendCounters.counters.length }
            : base;
        const discount =
          includeNext && !isSuppressed(state, weaponId)
            ? definition.conditionalAttachCost?.payForDiscount
            : undefined;
        const alternatives = requiredAttachmentPayments(state, weaponId, playerId);
        if (discount) {
          if (discount.cost.kind === "diminish") {
            if (state.deckOrder[playerId].length >= discount.cost.amount)
              alternatives.push({ diminishForAttach: discount.cost.amount });
          } else {
            for (const id of resolveEffectTargets(state, discount.cost.target, {
              state,
              playerId,
              sourceId: weaponId,
            })) {
              if (canSendToOblivion(state, id) && !banishesOnDeparture(state, id))
                alternatives.push({ sendForAttachId: id });
            }
          }
        }
        return alternatives.map((extra) => {
          const pips =
            discount && (extra.diminishForAttach || extra.sendForAttachId)
              ? {
                  ...price,
                  [discount.color]: Math.max(0, (price[discount.color] ?? 0) - discount.pips),
                }
              : price;
          return {
            option,
            spendTemper,
            spendCounters,
            spendTemperCount,
            ...extra,
            pips,
            payable: canPayAttachCost(state, playerId, pips),
          };
        });
      });
    });
  });
}

export function payAttachmentPrice(
  state: MatchState,
  weaponId: string,
  playerId: PlayerId,
  price: ReturnType<typeof attachmentPrices>[number],
) {
  const error = payAttachCost(state, playerId, price.pips);
  if (!error && price.spendTemper)
    state.cards[weaponId].counters.temper -= price.spendTemperCount ?? 1;
  if (!error && price.spendCounters) {
    const target = state.cards[price.spendCounters.cardId];
    for (const counter of price.spendCounters.counters) target.counters[counter]--;
    logMove(state, {
      type: "attach.counters",
      playerId,
      public: true,
      message: `Removed ${price.spendCounters.counters.join(", ")} from ${getDefinition(state, target.instanceId).name} to attach ${getDefinition(state, weaponId).name}.`,
    });
  }
  if (!error && price.diminishForAttach)
    executeEffects(
      [{ type: "diminish", amount: price.diminishForAttach, controller: "friendly" }],
      { state, playerId, sourceId: weaponId },
    );
  if (!error && price.sendForAttachId) {
    const cards = sendCardsToOblivionSimultaneously(state, [price.sendForAttachId], playerId);
    if (!cards.includes(price.sendForAttachId)) return "Could not pay the printed attach cost.";
    const def = getDefinition(state, weaponId);
    const mandatory =
      def.cardType === "accessory" ? def.conditionalAttachCost?.requiredPayment : undefined;
    if (mandatory?.kind === "send" && mandatory.oncePerTurn)
      state.oncePerTurnUsed[oncePerTurnObjectKey(state.cards[weaponId], "attach")] = true;
    logMove(state, {
      type: "attach.send",
      playerId,
      public: true,
      message: `Sent ${getDefinition(state, price.sendForAttachId).name} to Oblivion to attach ${getDefinition(state, weaponId).name}.`,
    });
  }
  if (!error && price.banishForAttachIds) {
    const definition = getDefinition(state, weaponId);
    const payment =
      definition.cardType === "accessory"
        ? definition.conditionalAttachCost?.requiredPayment
        : undefined;
    if (payment?.kind !== "banishDifferentNames") return "Unexpected banishment.";
    executeEffects([{ type: "banish", target: { type: "selected", zones: ["oblivion"] } }], {
      state,
      playerId,
      sourceId: weaponId,
      selectedCardIds: price.banishForAttachIds,
    });
    loseContenderHealth(state, playerId, payment.loseHealth, weaponId);
  }
  return error;
}

/** Shared effect-attachment legality (305.10, 310.5, 703.2a). */
function canAttachByEffect(
  weaponId: string,
  hostId: string,
  ctx: EffectContext,
  transferInClash = false,
): boolean {
  const { state } = ctx;
  const weapon = state.cards[weaponId];
  const host = state.cards[hostId];
  if (!weapon || !host || weapon.faceDown) return false;
  const definition = getDefinition(state, weaponId);
  if (
    definition.cardType !== "accessory" ||
    (definition.subtype !== "weapon" && definition.subtype !== "contender-weapon")
  )
    return false;
  const transferring =
    transferInClash &&
    weaponId === ctx.sourceId &&
    state.clash?.step === "beforeDamage" &&
    weapon.attachedTo &&
    weapon.attachedTo === ctx.sourceHostReference?.id &&
    weapon.attachedTo !== hostId &&
    (state.clash.attackerId === hostId || isClashDefender(state, hostId));
  if (transferInClash && !transferring) return false;
  const expectedHost =
    transferring && host.zone === "clash"
      ? "clash"
      : definition.subtype === "contender-weapon"
        ? "contender"
        : "clash";
  if (weapon.temporaryMods.some((mod) => mod.prohibitedAttachmentHostTypes?.includes(expectedHost)))
    return false;
  if (
    getDefinition(state, hostId).cardType !== expectedHost ||
    host.zone !== expectedHost ||
    host.faceDown
  )
    return false;
  if (
    !transferring &&
    definition.attachRestriction &&
    !resolveEffectTargets(state, definition.attachRestriction.host, {
      ...ctx,
      sourceId: weaponId,
      playerId: weapon.controller,
      resolvedController: undefined,
      friendlyAnchor: weapon.controller,
      targetId: hostId,
    }).includes(hostId)
  )
    return false;
  const extra =
    transferring && weapon.controller !== host.controller && !isSuppressed(state, weaponId)
      ? (definition.abilities ?? []).reduce(
          (n, a) =>
            a.kind === "static" &&
            a.condition?.type === "hostControlledBy" &&
            a.condition.controller === "opponent"
              ? n + (a.additionalWeaponAttachments ?? 0)
              : n,
          0,
        )
      : 0;
  return canAddWeaponAttachment(state, hostId, weaponId, extra);
}

function recordClashReturn(ctx: EffectContext, cardId: string) {
  const effectController = ctx.resolvedController ?? ctx.playerId;
  fireTriggers(
    ctx.state,
    { event: "returnedClashToHand", effectController, sourceId: ctx.sourceId, eventCardId: cardId },
    ctx,
  );
}

function observeCountersPlaced(
  ctx: EffectContext,
  card: RuntimeCard,
  counter: string,
  amount: number,
) {
  const { state, playerId } = ctx;
  // ST4-001 FAC. A placement is one event, not the running total on a card.
  if (
    counter === "toxic" &&
    amount >= 2 &&
    card.zone === "clash" &&
    getDefinition(state, card.instanceId).cardType === "clash"
  )
    fireTriggers(
      state,
      { event: "toxicCountersPlaced", sourceId: ctx.sourceId, eventCardId: card.instanceId },
      ctx,
    );

  if (
    counter !== "bounty" ||
    amount <= 0 ||
    card.zone !== "clash" ||
    getDefinition(state, card.instanceId).cardType !== "clash"
  )
    return;
  // Energy Blades cares about the recipient even if its controller placed the counter.
  fireTriggers(
    state,
    {
      event: "opposingClashMarked",
      sourceId: ctx.sourceId,
      eventCardId: card.instanceId,
      effectController: opponentOf(card.controller),
    },
    ctx,
  );
  if (card.controller === playerId) return;
  const marked = (state.markedOpposingClashThisTurn ??= {});
  if (marked[playerId]) return;
  marked[playerId] = true;
  fireTriggers(
    state,
    {
      event: "firstOpposingBounty",
      sourceId: ctx.sourceId,
      eventCardId: card.instanceId,
      effectController: playerId,
    },
    ctx,
  );
}

/** Record the controller of the effect even when the recipient owns the
 * new object. A change of owner without a change of controller is not a gift. */
function recordControlGift(ctx: EffectContext, card: RuntimeCard) {
  const playerId = ctx.resolvedController ?? ctx.playerId;
  if (card.controller === playerId) return;
  fireTriggers(
    ctx.state,
    {
      event: "gaveControl",
      effectController: playerId,
      sourceId: ctx.sourceId,
      eventCardId: card.instanceId,
    },
    { state: ctx.state, playerId, sourceId: ctx.sourceId },
  );
}

/** Record actual health gained, including Recover, before health-gain triggers. */
export function gainContenderHealth(
  state: MatchState,
  playerId: PlayerId,
  amount: number,
  effectSourceId: string,
): void {
  const player = state.players[playerId];
  const before = player.health;
  const reduction = activeStaticAbilities(state).reduce(
    (sum, { source, ability }) =>
      sum + (source.instanceId === player.contenderId ? (ability.reduceHealthGain ?? 0) : 0),
    0,
  );
  amount = Math.max(0, amount - reduction);
  if (amount > 0)
    fireTriggers(
      state,
      {
        event: "contenderWouldGainHealth",
        sourceId: player.contenderId,
        eventCardId: player.contenderId,
        effectSourceId,
        amount,
      },
      { state, playerId, sourceId: player.contenderId },
    );
  player.health = Math.min(player.maxHealth, player.health + Math.max(0, amount));
  const gained = player.health - before;
  const contenderId = player.contenderId;
  state.healthGainedThisTurn[playerId] += gained;
  logMove(state, {
    playerId,
    type: "effect.health",
    public: true,
    message: `${getDefinition(state, contenderId).name} gains ${gained} health, now ${player.health}.`,
  });
  if (gained > 0)
    fireTriggers(
      state,
      {
        event: "contenderGainedHealth",
        firstHealthGainThisTurn: state.healthGainedThisTurn[playerId] === gained,
        sourceId: contenderId,
        eventCardId: contenderId,
        effectSourceId,
        amount: gained,
      },
      { state, playerId, sourceId: contenderId },
    );
}

/** Rules 116.2-116.4: damage, effects, and health payments all cause health loss. */
export function loseContenderHealth(
  state: MatchState,
  playerId: PlayerId,
  amount: number,
  effectSourceId: string,
): void {
  loseContenderHealthBatch(state, [playerId], amount, effectSourceId);
}

/** 605.2e: apply all health changes before collecting any loss observer. */
function loseContenderHealthBatch(
  state: MatchState,
  playerIds: readonly PlayerId[],
  amount: number,
  effectSourceId: string,
): void {
  if (amount <= 0) return;
  const changes = [...new Set(playerIds)].map((playerId) => {
    const { health, contenderId } = state.players[playerId];
    const replacement =
      health > 0 && health <= amount
        ? activeStaticAbilities(state).find(
            (view) =>
              view.source.attachedTo === contenderId && view.ability.replaceLethalHealthLossToHost,
          )
        : undefined;
    return { playerId, contenderId, lost: replacement ? health - 1 : amount, replacement };
  });
  for (const { playerId, lost } of changes) {
    state.players[playerId].health -= lost;
    state.healthLostThisTurn[playerId] += lost;
  }
  for (const { contenderId, replacement } of changes) {
    if (!replacement) continue;
    state.cards[contenderId].temporaryMods.push({ prevent: "any", expires: "endOfTurn" });
    executeEffects([{ type: "endEmpowerment", destination: "bottomOfDeck" }], {
      state,
      playerId: replacement.source.controller,
      sourceId: replacement.source.instanceId,
    });
  }
  for (const { playerId, contenderId, lost } of changes) {
    if (lost === 0) continue;
    fireTriggers(
      state,
      {
        event: "contenderLostHealth",
        sourceId: contenderId,
        eventCardId: contenderId,
        effectSourceId,
        amount: lost,
      },
      { state, playerId, sourceId: contenderId },
    );
  }
}

function sourceDamagePrevented(
  state: MatchState,
  id: string,
  kind: "clash" | "non-clash",
): boolean {
  return (
    (kind === "clash" && !!state.clash?.preventAllDamage) ||
    !!state.cards[id]?.temporaryMods.some(
      (m) => m.preventAllDealtDamage || (kind === "clash" && m.preventDealtClashDamage),
    )
  );
}

/** Damage replacements run before a finite prevention barrier is allocated. */
export function damageAmountBeforePrevention(
  state: MatchState,
  targetId: string,
  baseAmount: number,
  damageType: "clash" | "non-clash",
  ctx: EffectContext,
): number {
  const target = state.cards[targetId];
  if (!target || baseAmount <= 0) return 0;
  const definition = getDefinition(state, targetId);
  let amount = baseAmount;
  if (damageType === "clash" && definition.cardType === "clash") {
    for (const view of activeStaticAbilities(state)) {
      if (view.source.attachedTo === targetId && view.ability.doubleClashDamageToHost) amount *= 2;
      const multiplier = view.ability.clashDamageMultiplier;
      if (
        multiplier &&
        resolveEffectTargets(state, multiplier.target ?? { type: "source" }, {
          state,
          playerId: view.source.controller,
          sourceId: view.source.instanceId,
        }).includes(ctx.sourceId) &&
        (!multiplier.affiliations ||
          hasAffiliationForEffect(state, target, view.source.controller, multiplier.affiliations))
      )
        amount *= multiplier.multiplier;
    }
  }
  // Static damage adjustments ("If a source you control would deal
  // non-clash damage to a Contender or Clash card you don't control, it
  // deals that much damage plus one instead"): the source's controller must
  // match the static's controller and an opposing target only.
  let adjusted = amount;
  for (const view of activeStaticAbilities(state)) {
    const adjustment = view.ability.damageAdjustment;
    if (!adjustment) continue;
    if (adjustment.damageType !== "any" && adjustment.damageType !== damageType) continue;
    if (adjustment.receivedFrom) {
      if (
        view.source.instanceId === targetId &&
        state.cards[ctx.sourceId] &&
        getDefinition(state, ctx.sourceId).cardType === adjustment.receivedFrom
      )
        adjusted += adjustment.amount;
      continue;
    }
    if (view.source.controller !== ctx.playerId) continue;
    if (target.controller === view.source.controller) continue;
    adjusted += adjustment.amount;
  }
  amount = adjusted;

  return Math.max(0, amount);
}

/** Rule 610.13. Only an actual prevention counts, and the controller
 * of the preventing effect may differ from the protected card's controller. */
export function recordAccessoryPrevention(
  state: MatchState,
  sourceId: string,
  controller: PlayerId,
) {
  if (
    state.preventedByAccessoryThisTurn?.[controller] ||
    (!state.cards[sourceId] && !state.retiredTokens[sourceId]) ||
    getDefinition(state, sourceId).cardType !== "accessory"
  )
    return;
  (state.preventedByAccessoryThisTurn ??= {})[controller] = true;
  fireTriggers(
    state,
    { event: "firstAccessoryPrevention", sourceId, effectController: controller },
    { state, playerId: controller, sourceId },
  );
}

function preventionOrigin(ctx: EffectContext) {
  return ctx.state.cards[ctx.sourceId] &&
    getDefinition(ctx.state, ctx.sourceId).cardType === "accessory"
    ? {
        preventionSource: {
          sourceId: ctx.sourceId,
          controller: ctx.resolvedController ?? ctx.playerId,
        },
      }
    : {};
}

/** Rule 117.2 - damage reduces defense first; contender excess lowers health. */
/** Applicable full-prevention instances remain distinct for the victim's choice. */
function fullDamagePreventions(
  state: MatchState,
  targetId: string,
  damageType: "clash" | "non-clash",
) {
  const target = state.cards[targetId];
  const temporary = target.temporaryMods.flatMap((mod, index) =>
    mod.prevent === damageType || mod.prevent === "any"
      ? [
          {
            id: `temporary-${index}`,
            label: mod.preventedDamageStatBonus
              ? getDefinition(state, mod.preventedDamageStatBonus.sourceId).name
              : "Damage protection",
            view: undefined,
            mod,
          },
        ]
      : [],
  );
  const statics = activeStaticAbilities(state).flatMap((view) => {
    const prevent = view.ability.preventDamage;
    if (!prevent || (prevent.damageType !== "any" && prevent.damageType !== damageType)) return [];
    if (
      !resolveEffectTargets(state, prevent.target, {
        state,
        playerId: view.source.controller,
        sourceId: view.source.instanceId,
      }).includes(targetId)
    )
      return [];
    return [
      {
        id: `static-${view.source.instanceId}-${view.abilityIndex}`,
        label: getDefinition(state, view.source.instanceId).name,
        mod: undefined,
        view,
      },
    ];
  });
  return [...temporary, ...statics];
}

function applyAdditionalPrevention(
  state: MatchState,
  selected: ReturnType<typeof fullDamagePreventions>[number],
  amount: number,
  unpreventable = false,
) {
  const origin = selected.mod?.preventionSource;
  if (origin && !unpreventable)
    recordAccessoryPrevention(state, origin.sourceId, origin.controller);
  const view = selected.view;
  if (!view) return;
  const { source, ability } = view;
  if (ability.preventDamage?.detachSource && source.attachedTo) detachCard(state, source);
  if (ability.preventDamage?.diminishDamage)
    executeEffects([{ type: "diminish", amount, controller: "friendly" }], {
      state,
      sourceId: source.instanceId,
      playerId: source.controller,
    });
  if (!unpreventable) recordAccessoryPrevention(state, source.instanceId, source.controller);
}

function finiteDamagePreventions(
  state: MatchState,
  targetId: string,
  damageType: "clash" | "non-clash",
) {
  return state.cards[targetId].temporaryMods.flatMap((mod, index) => {
    const barrier = mod.damageBarrier;
    return barrier &&
      barrier.remaining > 0 &&
      (barrier.damageType === "any" || barrier.damageType === damageType)
      ? [
          {
            id: `barrier-${index}`,
            scope: JSON.stringify([
              barrier.damageType,
              mod.expires,
              mod.grantedBy ?? null,
              mod.skipCurrentClash ?? false,
            ]),
            label: `Prevent next ${barrier.remaining} ${barrier.damageType} damage`,
            barrier,
          },
        ]
      : [];
  });
}

type PreventionDecisions = Readonly<Record<string, boolean | number>>;
/** Existing full prevention is true. A finite payment covers only that many points of this hit. */
export function paidPreventionAmount(
  decisions: PreventionDecisions | undefined,
  prefix: string,
): number {
  let total = 0;
  if (decisions)
    for (const [key, value] of Object.entries(decisions)) {
      if (!value || !key.startsWith(prefix)) continue;
      if (value === true) return Infinity;
      total += value;
    }
  return total;
}

/** 610.1/605.2b: use the same event, remaining amount and payment order in and out of combat. */
export function offerPaidDamagePrevention(
  state: MatchState,
  targetId: string,
  dealerId: string,
  damageType: "clash" | "non-clash",
  amount: number,
  decisions: PreventionDecisions | undefined,
  prefix: string,
  resume?: {
    damageEffect: Extract<AcEffect, { type: "dealDamage" }>;
    damageContext: Omit<EffectContext, "state">;
  },
): boolean {
  if (amount <= 0) return false;
  for (const { source, ability, abilityIndex } of activeStaticAbilities(state)) {
    const prevention = ability.paidDamagePrevention;
    if (!prevention || (prevention.damageType !== "any" && prevention.damageType !== damageType))
      continue;
    const key = prefix + (resume ? "" : targetId + ":") + source.instanceId + ":" + abilityIndex;
    if (decisions?.[key] !== undefined) continue;
    const playerId = source.controller;
    const context: EffectContext = {
      state,
      playerId,
      resolvedController: playerId,
      sourceId: source.instanceId,
    };
    if (!resolveEffectTargets(state, prevention.target, context).includes(targetId)) continue;
    const sendIds =
      prevention.send &&
      resolveEffectTargets(state, prevention.send, context).filter(
        (id) => !isMoveGuarded(state, id, playerId),
      );
    if (prevention.cost ? !canPayCost(state, playerId, prevention.cost) : !sendIds?.length)
      continue;
    const prevent = Math.min(prevention.limit ?? amount, amount);
    const options = sendIds
      ? sendIds.map((id) => ({
          id,
          label: "Send " + getDefinition(state, id).name + " to Oblivion",
        }))
      : [{ id: "yes", label: "Yes" }];
    state.pendingChoices.push({
      id: `choice-${state.nextChoiceNumber++}`,
      kind: "option",
      playerId,
      sourceId: source.instanceId,
      resolvedController: playerId,
      prompt: `Pay to prevent ${prevent} ${damageType} damage to ${getDefinition(state, targetId).name}?`,
      options: [...options, { id: "no", label: "No" }],
      cost: prevention.cost ? { kind: "resources", cost: prevention.cost } : undefined,
      effects: amount === prevent ? prevention.effects : [],
      paidDamagePrevention: {
        key,
        sendIds,
        limit: prevention.limit,
        targetId,
        dealerId,
        amount: prevent,
        ...resume,
      },
    });
    return true;
  }
  return false;
}

/** 610.9: source restrictions are live and belong to the barrier's controller. */
export function sharedBarrierApplies(
  state: MatchState,
  barrier: MatchState["sharedDamageBarriers"][number],
  damageType: "clash" | "non-clash",
  sourceId: string,
): boolean {
  if (barrier.damageType !== "any" && barrier.damageType !== damageType) return false;
  if (
    barrier.dealer &&
    (sourceId !== barrier.dealer.cardId ||
      (state.cards[sourceId]?.objectVersion ?? 0) !== barrier.dealer.version)
  )
    return false;
  const restriction = barrier.source;
  if (!restriction) return true;
  const source = state.cards[sourceId];
  if (!source) return false;
  if (
    restriction.cardTypes &&
    !restriction.cardTypes.includes(getDefinition(state, sourceId).cardType)
  )
    return false;
  if (restriction.controller === "friendly" && source.controller !== barrier.controller)
    return false;
  if (restriction.controller === "opponent" && source.controller === barrier.controller)
    return false;
  return true;
}

export function applyDamage(
  state: MatchState,
  targetId: string,
  baseAmount: number,
  damageType: "clash" | "non-clash",
  ctx: EffectContext,
  options?: {
    readonly unpreventable?: true;
    readonly prepaidPrevention?: number;
    readonly remainsUntilNextClashEnds?: true;
    readonly preventionOrder?: readonly string[];
    readonly deferChallenge?: boolean;
    /** A saved simultaneous-event allocation; omitted entries prevent zero. */
    readonly barrierAllocation?: Readonly<Record<number, number>>;
    readonly sharedBarrierAllocation?: Readonly<Record<string, number>>;
  },
): number {
  let amount = baseAmount;
  const target = state.cards[targetId];
  if (!target || amount <= 0) return 0;
  const definition = getDefinition(state, targetId);

  amount = damageAmountBeforePrevention(state, targetId, baseAmount, damageType, ctx);
  if (!options?.unpreventable) amount -= options?.prepaidPrevention ?? 0;
  if (amount <= 0) return 0;

  if (options?.unpreventable) {
    for (const prevention of fullDamagePreventions(state, targetId, damageType))
      applyAdditionalPrevention(state, prevention, amount, true);
  }
  if (!options?.unpreventable) {
    // 610.2: global Clash prevention and prevention from a specific source.
    if (sourceDamagePrevented(state, ctx.sourceId, damageType)) {
      logMove(state, {
        type: "effect.prevent",
        message:
          damageType === "clash"
            ? "Clash damage is prevented."
            : "Non-clash damage from this source is prevented.",
        public: true,
      });
      return 0;
    }

    const preventions = fullDamagePreventions(state, targetId, damageType);
    const processed = new Set<string>();
    const useLocalBarrier = (index: number, ordered = false): void => {
      const mod = target.temporaryMods[index];
      const barrier = mod?.damageBarrier;
      if (!barrier || (barrier.damageType !== "any" && barrier.damageType !== damageType)) return;
      const limit = options?.barrierAllocation
        ? (options.barrierAllocation[index] ?? 0)
        : barrier.remaining;
      const prevented = Math.min(Math.max(0, amount), barrier.remaining, limit);
      if (prevented <= 0) return;
      barrier.remaining -= prevented;
      amount -= prevented;
      if (mod.preventionSource)
        recordAccessoryPrevention(
          state,
          mod.preventionSource.sourceId,
          mod.preventionSource.controller,
        );
      logMove(state, {
        type: "effect.prevent",
        message: ordered
          ? `${definition.name} prevents ${prevented} ${damageType} damage with its finite barrier.`
          : `${definition.name} prevents ${prevented} ${damageType} damage.`,
        public: true,
      });
    };
    const useSharedBarrier = (barrier: MatchState["sharedDamageBarriers"][number]): void => {
      if (!sharedBarrierApplies(state, barrier, damageType, ctx.sourceId)) return;
      const limit = options?.sharedBarrierAllocation
        ? (options.sharedBarrierAllocation[barrier.id] ?? 0)
        : barrier.remaining;
      const prevented = Math.min(Math.max(0, amount), barrier.remaining, limit);
      if (prevented <= 0) return;
      barrier.remaining -= prevented;
      amount -= prevented;
      recordAccessoryPrevention(state, barrier.sourceId, barrier.controller);
      logMove(state, {
        type: "effect.prevent",
        message: `${getDefinition(state, barrier.sourceId).name} prevents ${prevented} ${damageType} damage to ${definition.name}.`,
        public: true,
      });
    };
    let selected = preventions[0];
    for (const id of options?.preventionOrder ?? []) {
      const full = preventions.find((entry) => entry.id === id);
      if (full) {
        selected = full;
        break;
      }
      if (processed.has(id)) continue;
      const shared = state.sharedDamageBarriers.find((barrier) => barrier.id === id);
      if (shared) useSharedBarrier(shared);
      else if (id.startsWith("barrier-"))
        useLocalBarrier(Number(id.slice("barrier-".length)), true);
      processed.add(id);
      if (amount <= 0) return 0;
    }
    if (selected) {
      applyAdditionalPrevention(state, selected, amount);
      const selectedMod = selected.mod;
      const bonus = selectedMod?.preventedDamageStatBonus;
      logMove(state, {
        type: "effect.prevent",
        message:
          selected.mod?.preventedDamageStatBonus ||
          selected.view?.ability.preventDamage?.detachSource ||
          selected.view?.ability.preventDamage?.diminishDamage
            ? `${selected.label} prevents ${amount} ${damageType} damage to ${definition.name}.`
            : `${definition.name} prevents the damage.`,
        public: true,
      });
      if (selectedMod && bonus && !clashStatIncreasesPrevented(state, targetId)) {
        target.temporaryMods.push({
          attack: amount * bonus.attack,
          defense: amount * bonus.defense,
          expires: selectedMod.expires,
        });
        logMove(state, {
          type: "effect.stats",
          message: `${definition.name} gets +${amount * bonus.attack}/+${amount * bonus.defense} from prevented damage.`,
          public: true,
        });
      }
      return 0;
    }

    // 610.7: spend every remaining applicable barrier at most once.
    for (const [index] of target.temporaryMods.entries()) {
      if (!processed.has(`barrier-${index}`)) useLocalBarrier(index);
      if (amount <= 0) return 0;
    }
    for (const barrier of state.sharedDamageBarriers) {
      if (!processed.has(barrier.id)) useSharedBarrier(barrier);
      if (amount <= 0) return 0;
    }
  }
  const recordDealtDamage = (dealt: number): void => {
    if (dealt <= 0) return;
    if (state.clash && state.cards[ctx.sourceId]) {
      state.cards[ctx.sourceId].dealtDamageThisClash = true;
      if (Object.values(state.cards).some((c) => c.attachedTo === ctx.sourceId))
        fireTriggers(
          state,
          {
            event: "hostDealtDamageDuringClash",
            sourceId: ctx.sourceId,
            eventCardId: targetId,
            amount: dealt,
          },
          ctx,
        );
    }
    state.damageDealtBySourceThisTurn[ctx.sourceId] =
      (state.damageDealtBySourceThisTurn[ctx.sourceId] ?? 0) + dealt;
    if (damageType !== "non-clash") return;
    const dealerController = state.cards[ctx.sourceId]?.controller ?? ctx.playerId;
    state.nonClashDamageDealtByPlayer[dealerController] =
      (state.nonClashDamageDealtByPlayer[dealerController] ?? 0) + dealt;
  };

  function markNonClashDamage(damage: number) {
    if (damage <= 0) return;
    target.phaseDamage += damage;
    if (options?.remainsUntilNextClashEnds)
      target.retainedPhaseDamage = (target.retainedPhaseDamage ?? 0) + damage;
    const dealerController =
      state.cards[ctx.sourceId]?.controller ?? ctx.resolvedController ?? ctx.playerId;
    if (
      !activeStaticAbilities(state).some(
        (view) =>
          view.source.controller === dealerController && view.ability.keepNonClashDamageThisTurn,
      )
    )
      return;
    target.turnPhaseDamage = (target.turnPhaseDamage ?? 0) + damage;
    if (options?.remainsUntilNextClashEnds)
      target.phaseDamageWithBothDurations = (target.phaseDamageWithBothDurations ?? 0) + damage;
  }

  if (definition.cardType === "clash") {
    recordDealtDamage(amount);
    if (damageType === "clash") {
      target.clashDamage += amount;
    } else {
      markNonClashDamage(amount);
      // Rule 704.6 - Enrage {X} is a numbered keyword; the printed value in
      // `keywordValues` is the whole ability, so gate on the value alone.
      const enrage = keywordValue(state, targetId, "enrage");
      if (enrage > 0 && !clashStatIncreasesPrevented(state, targetId)) {
        target.temporaryMods.push({
          attack: enrage * amount,
          defense: 0,
          expires: "endOfTurn",
        });
      }
      fireTriggers(
        state,
        { event: "dealtNonClashDamage", sourceId: ctx.sourceId, eventCardId: targetId, amount },
        ctx,
      );
    }
    logMove(state, {
      type: "effect.damage",
      message: `${definition.name} takes ${amount} ${damageType} damage.`,
      damage: { targetId, amount },
      public: true,
    });
    return amount;
  }

  if (definition.cardType === "contender") {
    const player = state.players[target.controller];
    const remainingDefense = Math.max(0, effectiveDefense(state, targetId));
    const absorbed = Math.min(amount, remainingDefense);
    const excess = amount - absorbed;
    if (damageType === "clash") {
      target.clashDamage += absorbed;
    } else {
      markNonClashDamage(absorbed);
    }
    if (excess > 0) {
      loseContenderHealth(state, target.controller, excess, ctx.sourceId);
    }
    logMove(state, {
      type: "effect.damage",
      playerId: target.controller,
      damage: { targetId, amount },
      message:
        excess > 0
          ? `${definition.name} takes ${amount} ${damageType} damage; ${excess} reduces health to ${player.health}.`
          : `${definition.name} absorbs ${amount} ${damageType} damage with defense.`,
      public: true,
    });
    // Rule 117.2b: Contender defense prevents assigned damage. Only
    // damage that lowers health was dealt and can cause damage triggers.
    if (excess > 0) {
      recordDealtDamage(excess);
      if (damageType === "clash" && state.cards[ctx.sourceId]?.controller !== target.controller) {
        const counts = (state.clashDamageToOpponentThisTurn ??= {});
        const attacker = opponentOf(target.controller);
        counts[attacker] = (counts[attacker] ?? 0) + excess;
      }
      if (
        damageType === "clash" &&
        !options?.deferChallenge &&
        state.cards[ctx.sourceId]?.controller !== target.controller
      )
        fireTriggers(
          state,
          {
            event: "dealtClashDamageToContender",
            sourceId: ctx.sourceId,
            eventCardId: targetId,
            amount: excess,
          },
          ctx,
        );
      if (!options?.deferChallenge && state.cards[ctx.sourceId]?.controller !== target.controller)
        fireTriggers(
          state,
          {
            event: "dealtDamageToContender",
            sourceId: ctx.sourceId,
            eventCardId: targetId,
            amount: excess,
            combatKind: damageType,
          },
          ctx,
        );
      fireTriggers(
        state,
        {
          event: "contenderDamaged",
          sourceId: ctx.sourceId,
          eventCardId: targetId,
          amount: excess,
          combatKind: damageType,
        },
        ctx,
      );
    }
    return excess;
  }

  if (definition.cardType === "action" || definition.cardType === "accessory") {
    // Rule 117.1a - damage can't be dealt to objects that are neither Clash cards nor Contenders.
    return 0;
  }
  return 0;
}

function playerIdsFor(
  ctx: EffectContext,
  controller: "friendly" | "opponent" | "any" | "active" | "eventSource",
): PlayerId[] {
  // "that player" effects resolve against whoever's turn it is.
  if (controller === "active") return [ctx.state.activePlayer];
  if (controller === "eventSource") {
    if (ctx.eventPlayerId !== undefined) return [ctx.eventPlayerId];
    // "That Clash card's controller": the controller of the event's source.
    const source = ctx.eventSourceId !== undefined ? ctx.state.cards[ctx.eventSourceId] : undefined;
    return source
      ? [
          source.instanceId === ctx.sourceId
            ? (ctx.resolvedController ?? source.controller)
            : source.controller,
        ]
      : [];
  }
  const resolved = controllerFor(ctx.playerId, controller);
  return resolved === "any" ? ["player-one", "player-two"] : [resolved];
}

/** Player targets and Contender/card targets share player-specific operations. */
function effectTargetPlayers(state: MatchState, target: AcTarget, ctx: EffectContext): PlayerId[] {
  return resolveEffectTargets(state, target, ctx).flatMap((id) =>
    id === "player-one" || id === "player-two"
      ? [id]
      : state.cards[id]
        ? [state.cards[id].controller]
        : [],
  );
}

type DiscardProgress = NonNullable<Extract<PendingChoice, { kind: "target" }>["discard"]>;

function discardCandidates(
  state: MatchState,
  playerId: PlayerId,
  cardTypes?: readonly AcCardType[],
  subtypes?: readonly string[],
): string[] {
  return Object.values(state.cards)
    .filter(
      (card) =>
        card.controller === playerId &&
        card.zone === "hand" &&
        (!cardTypes || cardTypes.includes(getDefinition(state, card.instanceId).cardType)) &&
        (!subtypes || matchesSubtypes(getDefinition(state, card.instanceId), subtypes)),
    )
    .map((card) => card.instanceId);
}

function discardOne(state: MatchState, cardId: string, effectSourceId?: string): void {
  const card = state.cards[cardId];
  const playerId = card.controller;
  moveCardToZone(state, cardId, "oblivion");
  state.discardedThisTurn[playerId] += 1;
  logMove(state, {
    playerId,
    type: "effect.discard",
    public: true,
    message: `${getDefinition(state, cardId).name} is discarded.`,
  });
  fireTriggers(
    state,
    { event: "cardDiscarded", sourceId: cardId, eventCardId: cardId, effectSourceId },
    { state, playerId, sourceId: cardId },
    { includeSources: [cardId] },
  );
}

/** A printed "one or more" discard watches the completed instruction, not each card. */
function fireDiscardBatch(state: MatchState, playerId: PlayerId, cardIds: readonly string[]): void {
  if (!cardIds.length) return;
  const sourceId = cardIds[0];
  fireTriggers(
    state,
    {
      event: "cardsDiscarded",
      sourceId,
      eventCardId: sourceId,
      eventPlayerId: playerId,
      amount: cardIds.length,
    },
    { state, playerId, sourceId },
    { includeSources: cardIds },
  );
}

function discardCards(state: MatchState, cardIds: readonly string[], effectSourceId: string): void {
  const batches = new Map<PlayerId, string[]>();
  for (const id of cardIds) {
    const card = state.cards[id];
    if (!card || card.zone !== "hand") continue;
    const batch = batches.get(card.controller) ?? [];
    batch.push(id);
    batches.set(card.controller, batch);
    discardOne(state, id, effectSourceId);
  }
  for (const [playerId, ids] of batches) fireDiscardBatch(state, playerId, ids);
}

function continueDiscard(
  state: MatchState,
  progress: DiscardProgress,
  ctx: EffectContext,
): Record<string, string> | undefined {
  const remaining = progress.remaining.map((entry) => ({ ...entry }));
  let count = progress.count;
  let first = progress.firstDiscarded;
  let batchCardIds = [...(progress.batchCardIds ?? [])];
  while (remaining.length) {
    const current = remaining[0];
    const candidates = discardCandidates(
      state,
      current.playerId,
      progress.cardTypes,
      progress.subtypes,
    );
    if (current.amount <= 0 || !candidates.length) {
      fireDiscardBatch(state, current.playerId, batchCardIds);
      batchCardIds = [];
      remaining.shift();
      continue;
    }
    if (candidates.length > 1) {
      const { state: _state, ...context } = ctx;
      state.pendingChoices.push({
        id: `choice-${state.nextChoiceNumber++}`,
        kind: "target",
        playerId: current.playerId,
        sourceId: ctx.sourceId,
        resolvedController: ctx.resolvedController,
        declaredTargetIds: ctx.declaredTargetIds,
        prompt: `Choose a card to discard (${current.amount} remaining)`,
        candidates,
        effects: [],
        discard: { ...progress, remaining, count, firstDiscarded: first, batchCardIds, context },
      });
      break;
    }
    discardOne(state, candidates[0], ctx.sourceId);
    batchCardIds.push(candidates[0]);
    first ??= candidates[0];
    count += 1;
    current.amount -= 1;
  }
  ctx.discardedCount = count;
  return progress.bind && first ? { [progress.bind]: first } : undefined;
}

/** Resolve a discard without changing the original effect controller. */
export function resolveDiscardChoice(
  state: MatchState,
  choice: Extract<PendingChoice, { kind: "target" }>,
  cardId: string,
): string | undefined {
  const progress = choice.discard;
  if (!progress) return "This is not a discard choice.";
  if (
    !discardCandidates(state, choice.playerId, progress.cardTypes, progress.subtypes).includes(
      cardId,
    )
  )
    return "That card is no longer eligible to discard.";
  const remaining = progress.remaining.map((entry) => ({ ...entry }));
  remaining[0].amount -= 1;
  discardOne(state, cardId, progress.context.sourceId);
  const ctx: EffectContext = { ...progress.context, state };
  const binding = continueDiscard(
    state,
    {
      ...progress,
      remaining,
      count: progress.count + 1,
      firstDiscarded: progress.firstDiscarded ?? cardId,
      batchCardIds: [...(progress.batchCardIds ?? []), cardId],
    },
    ctx,
  );
  for (const continuation of choice.continuations ?? []) {
    continuation.context = {
      ...continuation.context,
      discardedCount: ctx.discardedCount,
      bindings: { ...continuation.context.bindings, ...binding },
    };
  }
  return undefined;
}

/**
 * Resolve a printed numeric amount at execution time (rule 606): constants,
 * the declared X (rule 107.3), properties of bound cards, or live counts.
 */
function contextInitialAttack(ctx: EffectContext, cardId: string): number {
  const card = ctx.state.cards[cardId];
  if (card && !isInPlayZone(card) && ctx.initialAttackSnapshots?.[cardId] !== undefined) {
    return card.initialAttackAtLeave ?? ctx.initialAttackSnapshots[cardId];
  }
  return initialAttack(ctx.state, cardId);
}

export function evaluateAmount(amount: AcEffectAmount, ctx: EffectContext): number {
  if (typeof amount === "number") return amount;
  if (amount === "x") return Math.max(0, ctx.xValue ?? 0);
  if (amount.type === "playCostTotal") return ctx.playCostTotal ?? ctx.xValue ?? 0;
  if (amount.type === "clashEnteredThisTurn")
    return playerIdsFor(ctx, amount.controller).reduce(
      (sum, playerId) => sum + ctx.state.clashEnteredThisTurn[playerId],
      0,
    );
  if (amount.type === "eventAmount") {
    if (amount.ifEventCard && ctx.bindings?.[amount.ifEventCard] !== ctx.eventCardId) return 0;
    return Math.min(amount.max ?? Infinity, ctx.eventAmount ?? 0);
  }
  if (amount.type === "createdTokenCount") return ctx.createdTokenCount ?? 0;
  if (amount.type === "movedAttackPower") return ctx.movedAttackPower ?? 0;
  if (amount.type === "answeredPlayInitialCost") return ctx.answeredPlayInitialCost ?? 0;
  if (amount.type === "discardedCount")
    return Math.max(0, (ctx.discardedCount ?? 0) - (amount.minus ?? 0));
  if (amount.type === "countersRemovedCount") return ctx.countersRemovedCount ?? 0;
  if (amount.type === "selectedCount") return ctx.selectedCardIds?.length ?? 0;
  if (amount.type === "chosenCount") return ctx.chosenCount ?? 0;
  if (amount.type === "movedCount") {
    return ctx.movedCount ?? 0;
  }
  if (amount.type === "playedThisTurn") {
    return ctx.state.cardsPlayedThisTurn[ctx.playerId][amount.cardType] ?? 0;
  }
  if (amount.type === "movedResourceCostTotal") return ctx.movedResourceCostTotal ?? 0;
  if (amount.type === "counterTotal") {
    return resolveEffectTargets(ctx.state, amount.target, ctx).reduce(
      (total, id) => total + (ctx.state.cards[id]?.counters[amount.counter] ?? 0),
      0,
    );
  }
  if (amount.type === "countDifference")
    return Math.max(
      0,
      resolveEffectTargets(ctx.state, amount.left, ctx).length -
        resolveEffectTargets(ctx.state, amount.right, ctx).length,
    );
  if (amount.type === "count") {
    return resolveEffectTargets(ctx.state, amount.target, ctx).length;
  }
  if (amount.type === "eventCardProperty") {
    // A property of the triggering event's card ("damage equal to its cost"
    // on a defeated-observer trigger).
    const eventCardId = ctx.eventCardId;
    const eventCard = eventCardId ? ctx.state.cards[eventCardId] : undefined;
    if (!eventCard) return 0;
    switch (amount.property) {
      case "initialAttack":
        return contextInitialAttack(ctx, eventCard.instanceId);
      case "attack":
        return effectiveAttack(ctx.state, eventCardId!);
      case "defense":
        return effectiveDefense(ctx.state, eventCardId!);
      case "specificResourceCost":
        return specificResourceCost(ctx.state, eventCardId!);
      case "resourceCostTotal": {
        const definition = getDefinition(ctx.state, eventCardId!);
        return definition.cardType === "contender" ? 0 : definition.cost.total;
      }
      case "health":
        return ctx.state.players[eventCard.controller].health;
      default: {
        const unreachable: never = amount.property;
        throw new Error(`Unhandled event-card property: ${String(unreachable)}`);
      }
    }
  }
  if (amount.type === "sourceProperty") {
    // A live property of the effect's own source ("deal damage equal to
    // this card's ATK"), evaluated at execution time.
    const source = ctx.state.cards[ctx.sourceId];
    if (!source) return 0;
    switch (amount.property) {
      case "initialAttack":
        return contextInitialAttack(ctx, ctx.sourceId);
      case "attack":
        return effectiveAttack(ctx.state, ctx.sourceId);
      case "defense":
        return effectiveDefense(ctx.state, ctx.sourceId);
      case "specificResourceCost":
        return specificResourceCost(ctx.state, ctx.sourceId);
      case "resourceCostTotal": {
        const definition = getDefinition(ctx.state, ctx.sourceId);
        return definition.cardType === "contender" ? 0 : definition.cost.total;
      }
      case "health":
        return ctx.state.players[ctx.resolvedController ?? source.controller].health;
      default: {
        const unreachable: never = amount.property;
        throw new Error(`Unhandled source property: ${String(unreachable)}`);
      }
    }
  }
  const boundId = ctx.bindings?.[amount.binding];
  if (!boundId) return 0;
  const bound = ctx.state.cards[boundId];
  if (!bound) return 0;
  let value: number;
  switch (amount.property) {
    case "specificResourceCost": {
      value = specificResourceCost(ctx.state, boundId);
      break;
    }
    case "resourceCostTotal": {
      const definition = getDefinition(ctx.state, boundId);
      value = definition.cardType === "contender" ? 0 : definition.cost.total;
      break;
    }
    case "initialAttack":
      value = contextInitialAttack(ctx, boundId);
      break;
    case "attack":
      value = effectiveAttack(ctx.state, boundId);
      break;
    case "defense":
      value = effectiveDefense(ctx.state, boundId);
      break;
    case "health":
      value = ctx.state.players[bound.controller].health;
      break;
    default: {
      const unreachable: never = amount.property;
      throw new Error(`Unhandled bound property: ${String(unreachable)}`);
    }
  }
  return Math.min(value + (amount.plus ?? 0), amount.max ?? Infinity);
}

/** 703.8a: public visibility belongs to the resolving effect, never to log parsing. */
function revealCard(ctx: EffectContext, cardId: string, playerId?: PlayerId): void {
  const card = ctx.state.cards[cardId];
  if (!card) return;
  const ref = {
    cardId,
    objectVersion: card.objectVersion ?? 0,
    revealVersion: card.revealVersion ?? 0,
    zone: card.zone,
  };
  const previous = ctx.publicReveals ?? [];
  if (
    !previous.some(
      (entry) =>
        entry.cardId === cardId &&
        entry.objectVersion === ref.objectVersion &&
        entry.revealVersion === ref.revealVersion &&
        entry.zone === ref.zone,
    )
  ) {
    ctx.publicReveals = [...previous, ref];
  }
  logMove(ctx.state, {
    ...(playerId ? { playerId } : {}),
    type: "effect.reveal",
    public: true,
    message: `${getDefinition(ctx.state, cardId).name} is revealed.`,
  });
}

/** A delayed defeat trigger goes on Standby as a separate object (603.3).
 * Keep the causal event and the original values, then declare fresh targets. */
function defeatContext(
  ctx: EffectContext,
  cardId: string,
  effects: readonly AcEffect[],
): Omit<EffectContext, "state"> {
  const { state, ...original } = ctx;
  // An explicitly numbered declaration, e.g. AC8-084's player, belongs
  // to the original effect. Unnumbered choices start on the new trigger.
  const inherited = collectChosenSelectorEntries(effects).some(
    ({ target }) => target.type === "declared",
  );

  return {
    ...original,
    targetId: undefined,
    hostTargetId: undefined,
    effectTargets: undefined,
    effectHostTargets: undefined,
    declaredTargetIds: inherited ? ctx.declaredTargetIds : undefined,
    targetObjectVersions: inherited ? ctx.targetObjectVersions : undefined,
    targetObjectVersionsByIndex: inherited ? ctx.targetObjectVersionsByIndex : undefined,
    eventCardId: cardId,
    eventCardObjectVersion: state.cards[cardId].objectVersion,
  };
}

export function executeEffects(
  effects: readonly AcEffect[],
  ctx: EffectContext,
  usePerEffectTargets = true,
): void {
  refreshKeywordGainProhibitions(ctx.state);
  let bindings: Readonly<Record<string, string>> = ctx.bindings ?? {};
  const initialAttackSnapshots = { ...ctx.initialAttackSnapshots };
  const source = ctx.state.cards[ctx.sourceId];
  if (source && isInPlayZone(source) && initialAttackSnapshots[ctx.sourceId] === undefined) {
    initialAttackSnapshots[ctx.sourceId] = initialAttack(ctx.state, ctx.sourceId);
  }
  let effectIndex = 0;
  for (const effect of effects) {
    if (ctx.state.phase.name === "complete") return;
    // Multi-target activations hand each top-level effect its own chosen
    // target, in the order the player declared them (rule 113.6).
    const scoped: EffectContext = {
      ...ctx,
      initialAttackSnapshots,
      bindings,
      // Children inherit this instruction's chosen object. Only siblings consume
      // the activation's target list, including any suspended continuation.
      effectTargets: undefined,
      effectHostTargets: undefined,
      ...(usePerEffectTargets && ctx.effectTargets !== undefined
        ? { targetId: ctx.effectTargets[effectIndex] }
        : {}),
      ...(usePerEffectTargets && ctx.effectHostTargets !== undefined
        ? { hostTargetId: ctx.effectHostTargets[effectIndex] }
        : {}),
    };
    const choicesBefore = ctx.state.pendingChoices.length;
    if (
      effect.type === "sendToOblivion" ||
      effect.type === "banish" ||
      effect.type === "returnToHand" ||
      effect.type === "tutor"
    ) {
      for (const id of resolveEffectTargets(ctx.state, effect.target, scoped)) {
        if (ctx.state.cards[id] && isInPlayZone(ctx.state.cards[id])) {
          initialAttackSnapshots[id] = initialAttack(ctx.state, id);
        }
      }
    }
    const sourceBefore = ctx.state.cards[ctx.sourceId]?.objectVersion ?? 0;
    const referenceBefore = scoped.sourceReferenceObjectVersion ?? scoped.sourceObjectVersion;
    const produced = executeEffect(effect, scoped);
    // A sequence explicitly moving "this card" can refer to its destination
    // in the next instruction. External moves never advance this reference.
    if (
      "target" in effect &&
      effect.target &&
      (effect.target.type === "source" || effect.target.type === "self") &&
      (referenceBefore === undefined || referenceBefore === sourceBefore) &&
      ctx.state.cards[ctx.sourceId]?.objectVersion !== sourceBefore
    ) {
      scoped.sourceReferenceObjectVersion = ctx.state.cards[ctx.sourceId]?.objectVersion;
    }
    ctx.sourceReferenceObjectVersion = scoped.sourceReferenceObjectVersion;
    ctx.publicReveals = scoped.publicReveals;
    refreshKeywordGainProhibitions(ctx.state);
    if (produced) bindings = { ...bindings, ...produced };
    // The scratch counts written by handToDeck and discard carry into later
    // effects ("put your hand on the bottom. If you do, draw that many";
    // "-1/-1 for each card discarded this way").
    ctx.movedCount = scoped.movedCount;
    ctx.createdTokenCount = scoped.createdTokenCount;
    ctx.movedResourceCostTotal = scoped.movedResourceCostTotal;
    ctx.movedAttackPower = scoped.movedAttackPower;
    ctx.diminishedHadDiscover = scoped.diminishedHadDiscover;
    ctx.discardedCount = scoped.discardedCount;
    ctx.countersAddedCount = scoped.countersAddedCount;
    ctx.countersRemovedCount = scoped.countersRemovedCount;
    effectIndex += 1;
    if (ctx.state.pendingChoices.length > choicesBefore) {
      // Preserve the reveal on every newly suspended branch, including nested choices.
      for (let index = choicesBefore; index < ctx.state.pendingChoices.length; index++) {
        const choice = ctx.state.pendingChoices[index];
        ctx.state.pendingChoices[index] = {
          ...choice,
          xValue: choice.xValue ?? scoped.xValue,
          publicReveals: [...(choice.publicReveals ?? []), ...(scoped.publicReveals ?? [])],
        };
      }
      const remaining = effects.slice(effectIndex);
      if (remaining.length) {
        const index = ctx.state.pendingChoices.length - 1;
        const choice = ctx.state.pendingChoices[index];
        const { state: _state, ...context } = {
          ...scoped,
          bindings,
          effectTargets: usePerEffectTargets ? ctx.effectTargets?.slice(effectIndex) : undefined,
          effectHostTargets: usePerEffectTargets
            ? ctx.effectHostTargets?.slice(effectIndex)
            : undefined,
        };
        ctx.state.pendingChoices[index] = {
          ...choice,
          continuations: [...(choice.continuations ?? []), { effects: remaining, context }],
        };
      }
      return;
    }
  }
}

/** Legal partners for the optional simultaneous source-and-card send (605.2b/e). */
export function optionalSendPartnerIds(
  state: MatchState,
  effect: Extract<AcEffect, { type: "optionalSendSourceAndCard" }>,
  ctx: EffectContext,
): string[] {
  const controller = ctx.resolvedController ?? ctx.playerId;
  const sourceId = resolveEffectTargets(
    state,
    { type: "source", zones: ["clash", "accessory", "clashground"] },
    ctx,
  )[0];
  // 400.6: a departed/new source object cannot consume only the partner.
  if (!sourceId || isMoveGuarded(state, sourceId, controller)) return [];
  return resolveEffectTargets(state, effect.target, ctx).filter(
    (id) =>
      id !== sourceId &&
      getDefinition(state, id).cardType !== "contender" &&
      !isMoveGuarded(state, id, controller),
  );
}

/** A mode marked with a mandatory move must have a card that can make that move (605.2b). */
export function modeCanMakeRequiredMove(
  option: Extract<AcEffect, { type: "chooseOne" }>["options"][number],
  ctx: EffectContext,
  declaring = false,
): boolean {
  const requirement = option.moveRequirement;
  if (!requirement) return true;
  const target: AcTarget =
    declaring && requirement.target.type === "declared"
      ? { ...requirement.target.selector, chosen: false }
      : declaring && "chosen" in requirement.target
        ? { ...requirement.target, chosen: false }
        : requirement.target;
  return resolveEffectTargets(ctx.state, target, ctx).some(
    (id) =>
      !isMoveGuarded(
        ctx.state,
        id,
        ctx.resolvedController ?? ctx.playerId,
        requirement.destination === "sendOblivion" ? undefined : requirement.destination,
      ),
  );
}

/**
 * Executes one effect and returns the binding it captured, if any (rule
 * 608.2): `sendToOblivion`/`banish` with a `bind` capture their first moved
 * card for later `boundProperty` amounts.
 */
function executeEffect(effect: AcEffect, ctx: EffectContext): Record<string, string> | undefined {
  const { state } = ctx;
  switch (effect.type) {
    case "effectGroup": {
      // 605.2h checks the paragraph's targets once before it resolves. A later
      // paragraph is an independent effect and still gets its own attempt.
      for (const { target, index } of collectChosenSelectorEntries(effect.effects)) {
        if (target.type === "declared" && target.optional && !ctx.declaredTargetIds?.[index])
          continue;
        const targetCtx =
          index === 1 && target.type !== "declared" ? { ...ctx, targetId: ctx.hostTargetId } : ctx;
        if (resolveEffectTargets(state, target, targetCtx).length === 0) return;
      }
      // Legacy activation maps index top-level effects. All instructions in
      // this paragraph inherit the already-scoped target instead.
      executeEffects(effect.effects, ctx, false);
      return;
    }
    case "putIntoOwnerResource": {
      for (const cardId of resolveEffectTargets(state, effect.target, ctx)) {
        const card = state.cards[cardId];
        if (
          !card ||
          !canEnterResource(state, cardId, card.owner) ||
          isMoveGuarded(
            state,
            cardId,
            ctx.resolvedController ?? ctx.playerId,
            "resource",
            card.owner,
          )
        )
          continue;
        moveCardToZone(state, cardId, "resource");
        if (card.zone !== "resource" || card.tokenLeftPlay) continue;
        card.controller = card.owner;
        card.faceDown = setsResourcesFaceDown(state, card.owner);
        card.ready = !(effect.engaged ?? false);
        logMove(state, {
          type: "effect.resource",
          public: true,
          message: `${card.faceDown ? "A card" : getDefinition(state, cardId).name} is put into its owner's Resource Zone${effect.engaged ? " engaged" : ""}.`,
        });
      }
      return;
    }
    case "playSourceFromOblivion":
    case "playSourceFromHand": {
      const source = state.cards[ctx.sourceId];
      const fromZone = effect.type === "playSourceFromHand" ? "hand" : "oblivion";
      if (
        !source ||
        source.controller !== ctx.playerId ||
        !resolveEffectTargets(state, { type: "source", zones: [fromZone] }, ctx).length
      )
        return;
      const name = getDefinition(state, source.instanceId).name;
      state.pendingChoices.push({
        id: `choice-${state.nextChoiceNumber++}`,
        kind: "option",
        playerId: ctx.playerId,
        sourceId: ctx.sourceId,
        prompt:
          fromZone === "hand"
            ? `Reveal and play ${name} from hand?`
            : `Play ${name} from Oblivion?`,
        options: [
          {
            id: ctx.sourceId,
            label: fromZone === "hand" ? "Reveal and play" : "Play from Oblivion",
          },
          { id: "decline", label: "Decline" },
        ],
        effects: [],
        effectPlay:
          effect.type === "playSourceFromHand"
            ? { fromZone, afterEnter: effect.afterEnter }
            : { fromZone, enterWithCounter: effect.enterWithCounter },
      });
      return;
    }
    case "playClashFromOblivion":
    case "playClashFromAmbush":
    case "playClashFromBanish": {
      const fromZone =
        effect.type === "playClashFromAmbush"
          ? "accessory"
          : effect.type === "playClashFromBanish"
            ? "banished"
            : "oblivion";
      const ids = resolveEffectTargets(state, effect.target, ctx).filter(
        (id) => state.cards[id]?.zone === fromZone && getDefinition(state, id).cardType === "clash",
      );
      if (!ids.length) return;
      state.pendingChoices.push({
        id: `choice-${state.nextChoiceNumber++}`,
        kind: "option",
        playerId: ctx.playerId,
        sourceId: ctx.sourceId,
        prompt:
          fromZone === "accessory"
            ? "Flip face up and play this Ambush card?"
            : fromZone === "banished"
              ? "Play this card from your Banish Zone?"
              : "Choose a card to play from Oblivion now, or decline",
        options: [
          ...ids.map((id) => ({ id, label: getDefinition(state, id).name })),
          { id: "decline", label: "Decline" },
        ],
        effects: [],
        effectPlay: {
          fromZone,
          additionalResourceCost: effect.additionalResourceCost,
          banishOnLeave: effect.banishOnLeave,
          banishAtEndOfTurn: effect.banishAtEndOfTurn,
        },
      });
      return;
    }
    case "grantPlayFromOblivion": {
      for (const cardId of resolveEffectTargets(state, effect.target, ctx)) {
        const card = state.cards[cardId];
        if (card.zone !== "oblivion") continue;
        state.playPermissions.push({
          cardId,
          objectVersion: card.objectVersion ?? 0,
          playerId: ctx.playerId,
          turn: state.turnNumber,
          anyColor: effect.anyColor ?? false,
          ...(effect.free ? { free: true as const } : {}),
          banishOnLeave: effect.banishOnLeave ?? false,
          ...(effect.untilNextTurn ? { untilNextTurn: true as const } : {}),
          ...(effect.reducePips ? { reducePips: effect.reducePips } : {}),
          ...(effect.banishOnResolution ? { banishOnResolution: true as const } : {}),
        });
        logMove(state, {
          type: "effect.playPermission",
          playerId: ctx.playerId,
          public: true,
          message: `${state.players[ctx.playerId].name} may play ${getDefinition(state, cardId).name} from Oblivion ${effect.untilNextTurn ? "until the start of their next turn" : "this turn"}.`,
        });
      }
      return;
    }
    case "selectEnterEffects": {
      const players = effectTargetPlayers(state, effect.target, ctx);
      const available =
        effect.available ??
        Object.values(state.cards)
          .filter((card) => players.includes(card.controller) && isInPlayZone(card))
          .flatMap((card) =>
            replayableEnterAbilities(state, card.instanceId).map((ability) => ({
              cardId: card.instanceId,
              ability,
            })),
          )
          .filter(
            (entry) => replayedTrigger(state, entry.cardId, entry.ability, ctx) !== undefined,
          );
      const selected = effect.selected ?? [];
      if (!available.length) {
        executeEffects([{ type: "queueEnterEffects", selected }], ctx);
        return;
      }
      executeEffects(
        [
          {
            type: "chooseOne",
            prompt: "Choose the next Enter effect to resolve, or finish",
            options: [
              { label: "Done", effects: [{ type: "queueEnterEffects", selected }] },
              ...available.map((entry, index) => ({
                label: `${getDefinition(state, entry.cardId).name}: ${entry.ability.text}`,
                effects: [
                  {
                    ...effect,
                    available: available.filter((_, at) => at !== index),
                    selected: [...selected, entry],
                  },
                ],
              })),
            ],
          },
        ],
        ctx,
      );
      return;
    }
    case "queueEnterEffects": {
      // Select the complete batch before any chosen effect can change a source (603.3b).
      const groupId = `enter-order-${state.nextStandbyNumber}`;
      for (const { index, entry } of effect.selected
        .map((entry, index) => ({ entry, index }))
        .reverse()) {
        const trigger = replayedTrigger(state, entry.cardId, entry.ability, ctx);
        if (trigger)
          state.pendingTriggers.push({
            ...trigger,
            id: `trigger-${state.nextStandbyNumber++}`,
            resolutionOrder: { groupId, index },
          });
      }
      return;
    }
    case "replayVictory": {
      const [cardId] = resolveEffectTargets(state, effect.target, ctx);
      if (!cardId) return;
      const options = activeReplayAbilities(state, cardId, "victory").flatMap((ability) => {
        if (!replayedTrigger(state, cardId, ability, ctx)) return [];
        const effects: AcEffect[] = [{ type: "resolveReplayedAbility", cardId, ability }];
        return [{ label: ability.text, effects }];
      });
      if (options.length === 1) executeEffects(options[0].effects, ctx);
      if (options.length > 1)
        executeEffects(
          [
            {
              type: "chooseOne",
              prompt: "Activate one Victory effect",
              duringResolution: true,
              options,
            },
          ],
          ctx,
        );
      return;
    }
    case "replayEnter": {
      const replay: AcEffect[] = [];
      for (const cardId of resolveEffectTargets(state, effect.target, ctx)) {
        const card = state.cards[cardId];
        if (!card || card.zone !== "clash" || getDefinition(state, cardId).cardType !== "clash")
          continue;
        const abilities = replayableEnterAbilities(state, cardId);
        replay.push(
          ...abilities.map(
            (ability): AcEffect => ({
              type: "resolveReplayedAbility",
              cardId,
              ability,
            }),
          ),
        );
      }
      executeEffects(replay, ctx);
      return;
    }
    case "resolveReplayedAbility": {
      const trigger = replayedTrigger(state, effect.cardId, effect.ability, ctx);
      if (trigger) runQueuedTrigger(state, trigger);
      return;
    }
    case "playerChoice": {
      const captured = effect.controllerBinding
        ? ctx.bindings?.[effect.controllerBinding]
        : undefined;
      const players: PlayerId[] = effect.target
        ? effectTargetPlayers(state, effect.target, ctx)
        : effect.controllerBinding
          ? captured === "player-one" || captured === "player-two"
            ? [captured]
            : []
          : playerIdsFor(ctx, effect.controller);
      for (const playerId of players)
        executeEffects(effect.effects, {
          ...ctx,
          playerId,
          resolvedController: ctx.resolvedController ?? ctx.playerId,
          friendlyAnchor: playerId,
        });
      return;
    }
    case "bindTarget": {
      const id = effect.target ? resolveEffectTargets(state, effect.target, ctx)[0] : ctx.targetId;
      const target = id ? state.cards[id] : undefined;
      return target
        ? {
            [effect.binding]: target.instanceId,
            ...(effect.controllerBinding ? { [effect.controllerBinding]: target.controller } : {}),
          }
        : undefined;
    }
    case "optionalSetAmbush": {
      const cards = resolveEffectTargets(state, effect.target, ctx).filter(
        (id) =>
          state.cards[id].zone === "hand" &&
          effectiveKeywords(state, id).includes("ambush") &&
          !isMoveGuarded(state, id, ctx.resolvedController ?? ctx.playerId, "accessory"),
      );
      if (cards.length)
        executeEffects(
          [
            {
              type: "optional",
              prompt: "Set the returned Ambush card and ready a resource?",
              effects: [
                { type: "setFaceDown", target: effect.target },
                {
                  type: "conditional",
                  condition: { type: "movedCountAtLeast", value: 1 },
                  then: effect.then ?? [],
                },
              ],
            },
          ],
          ctx,
        );
      return;
    }
    case "putClashFaceDown": {
      let moved = false;
      for (const cardId of resolveEffectTargets(state, effect.target, ctx)) {
        const card = state.cards[cardId];
        if (
          !card ||
          card.zone !== "clash" ||
          card.faceDown ||
          card.controller !== (ctx.resolvedController ?? ctx.playerId) ||
          getDefinition(state, cardId).cardType !== "clash" ||
          !effectiveKeywords(state, cardId).includes("ambush") ||
          isMoveGuarded(state, cardId, ctx.resolvedController ?? ctx.playerId, "accessory")
        )
          continue;
        moveCardToZone(state, cardId, "accessory", ctx.resolvedController ?? ctx.playerId);
        const placed = state.cards[cardId];
        if (placed.zone !== "accessory" || placed.tokenLeftPlay) continue;
        // This in-play zone transfer is not a new play or the setting action (304.3).
        // Keep the permanent's ready/engaged status and enforce 704.17g.
        placed.faceDown = true;
        placed.setOnTurn = state.turnNumber;
        moved = true;
        logMove(state, {
          type: "effect.putClashFaceDown",
          message: `${getDefinition(state, cardId).name} moves face down to the Accessory Zone.`,
          public: true,
        });
      }
      if (moved) executeEffects(effect.thenIfMoved ?? [], ctx);
      return;
    }
    case "setFaceDown": {
      ctx.movedCount = 0;
      for (const cardId of resolveEffectTargets(state, effect.target, ctx)) {
        const card = state.cards[cardId];
        if (card.controller !== ctx.playerId || card.zone !== (effect.fromZone ?? "hand")) continue;
        const definition = getDefinition(state, cardId);
        if (
          !(definition.cardType === "accessory" && definition.subtype === "trap") &&
          !("keywords" in definition && definition.keywords?.includes("ambush"))
        )
          continue;
        if (isMoveGuarded(state, cardId, ctx.resolvedController ?? ctx.playerId, "accessory"))
          continue;
        moveCardToZone(state, cardId, "accessory");
        const placed = state.cards[cardId];
        if (placed.zone !== "accessory" || placed.tokenLeftPlay) continue;
        ctx.movedCount += 1;
        card.faceDown = true;
        card.setOnTurn = state.turnNumber;
        card.ready = true;
        fireTriggers(
          state,
          { event: "cardSet", sourceId: cardId, cardType: definition.cardType },
          ctx,
        );
      }
      return;
    }
    case "withX": {
      const xValue = Math.max(0, Math.floor(evaluateAmount(effect.amount, ctx)));
      executeEffects(effect.effects, { ...ctx, xValue });
      return;
    }
    case "copyTokens": {
      // 708.2: start from token characteristics, not the current counters, attachments or status.
      const effects: AcEffect[] = [];
      const names = new Set<string>();
      for (const id of resolveEffectTargets(state, effect.target, ctx)) {
        const card = state.cards[id];
        if (!card?.isToken || !isInPlayZone(card)) continue;
        const face = state.definitions[card.definitionId];
        if (
          face.cardType === "clash" ||
          (face.cardType === "accessory" && face.subtype !== "trap")
        ) {
          if (effect.distinctNames && names.has(face.name)) continue;
          names.add(face.name);
          effects.push({ type: "createTokens", token: face, amount: 1, controller: "friendly" });
        }
      }
      executeEffects(effects, ctx);
      return;
    }
    case "resolveSelected":
      if (effect.payShroud) {
        const total = targetingCost(state, ctx.resolvedController ?? ctx.playerId, effect.cardIds);
        if (total && payCost(state, ctx.playerId, { total })) return;
      }
      executeEffects(effect.effects, { ...ctx, selectedCardIds: effect.cardIds });
      return;
    case "selectCards": {
      const selected = effect.selected ?? [];
      const candidates = resolveEffectTargets(state, effect.target, ctx).filter(
        (id) =>
          !selected.includes(id) &&
          (!effect.targeted ||
            canPayCost(state, ctx.playerId, {
              total: targetingCost(state, ctx.resolvedController ?? ctx.playerId, [
                ...selected,
                id,
              ]),
            })) &&
          (effect.fromTop === undefined ||
            state.deckOrder[ctx.playerId].slice(0, effect.fromTop).includes(id)) &&
          (!effect.distinctNames ||
            !selected.some(
              (picked) =>
                getDefinition(state, picked).name.toLowerCase() ===
                getDefinition(state, id).name.toLowerCase(),
            )) &&
          (effect.combinedCostAtMost === undefined ||
            selected.reduce((sum, picked) => sum + initialResourceCost(state, picked), 0) +
              initialResourceCost(state, id) <=
              effect.combinedCostAtMost) &&
          (!effect.targeted ||
            !blockedBySafeguard(
              state,
              state.cards[id],
              ctx.resolvedController ?? ctx.playerId,
              effect.targeted === "ignoreSafeguard",
              ctx.sourceId,
            )) &&
          (!effect.moveRequirement ||
            !isMoveGuarded(
              state,
              id,
              // Resource eligibility belongs to the recipient's zone, even
              // when an opponent controls the effect (Magnate, Observing).
              effect.moveRequirement === "resource"
                ? (ctx.friendlyAnchor ?? ctx.playerId)
                : (ctx.resolvedController ?? ctx.playerId),
              effect.moveRequirement === "sendOblivion" ? undefined : effect.moveRequirement,
            )) &&
          (!effect.distinctTypes ||
            !selected.some(
              (picked) =>
                getDefinition(state, picked).cardType === getDefinition(state, id).cardType,
            )) &&
          (!effect.sameController ||
            !selected.length ||
            state.cards[id].controller === state.cards[selected[0]].controller),
      );
      const max = Math.max(0, Math.floor(evaluateAmount(effect.max, ctx)));
      const min = Math.min(max, Math.max(0, Math.floor(evaluateAmount(effect.min, ctx))));
      if (selected.length >= max || !candidates.length) {
        executeEffects(
          [
            {
              type: "resolveSelected",
              cardIds: selected,
              effects: effect.then,
              ...(effect.targeted ? { payShroud: true as const } : {}),
            },
          ],
          ctx,
        );
        return;
      }
      const options: { label: string; effects: readonly AcEffect[] }[] = candidates.map(
        (cardId) => ({
          label: getDefinition(state, cardId).name,
          effects: [{ ...effect, min, max, selected: [...selected, cardId] }],
        }),
      );
      if (selected.length >= min)
        options.push({
          label: "Done",
          effects: [
            {
              type: "resolveSelected",
              cardIds: selected,
              effects: effect.then,
              ...(effect.targeted ? { payShroud: true as const } : {}),
            },
          ],
        });
      executeEffects(
        [{ type: "chooseOne", prompt: effect.prompt ?? "Choose cards", options }],
        ctx,
      );
      return;
    }
    case "banishOnLeave": {
      if (effect.duration === "endOfClash" && !state.clash) return;
      for (const id of resolveEffectTargets(state, effect.target, ctx))
        state.cards[id].temporaryMods.push({
          banishOnLeave: true,
          expires: effect.duration ?? "permanent",
          ...(effect.duration === "startOfGrantedNextTurn" ||
          effect.duration === "endOfGrantedNextTurn"
            ? { grantedBy: ctx.playerId }
            : {}),
          ...(effect.duration === "endOfNextClashThisTurn" || effect.duration === "endOfNextClash"
            ? { skipCurrentClash: state.clash !== null }
            : {}),
        });
      return;
    }
    case "banishTop": {
      const eligible = playerIdsFor(ctx, effect.controller).flatMap((playerId) => {
        const cardId = state.deckOrder[playerId][0];
        return cardId &&
          !isMoveGuarded(state, cardId, ctx.resolvedController ?? ctx.playerId, "banished")
          ? [cardId]
          : [];
      });
      if (effect.optional) {
        if (eligible.length)
          executeEffects(
            [
              {
                type: "optional",
                prompt: "Banish the top card of your deck?",
                effects: [{ ...effect, optional: undefined }],
              },
            ],
            ctx,
          );
        return;
      }
      ctx.movedCount = 0;
      for (const cardId of eligible) {
        moveCardToZone(state, cardId, "banished", ctx.playerId);
        if (state.cards[cardId].zone === "banished") ctx.movedCount += 1;
      }
      if (ctx.movedCount) executeEffects(effect.thenIfMoved ?? [], ctx);
      return;
    }
    case "foretell": {
      const deckPlayer = effect.target
        ? effectTargetPlayers(state, effect.target, ctx)[0]
        : effect.controller === "opponent"
          ? opponentOf(ctx.playerId)
          : ctx.playerId;
      if (!deckPlayer) return;
      executeEffects(
        [
          {
            type: "orderDeckCards",
            topOnly: effect.topOnly,
            controller: deckPlayer === ctx.playerId ? "friendly" : "opponent",
            remaining: state.deckOrder[deckPlayer].slice(0, effect.amount),
            top: [],
            bottom: [],
            then: effect.then ?? [],
          },
        ],
        ctx,
      );
      return;
    }
    case "orderDeckCards": {
      const deckPlayer = effect.controller === "opponent" ? opponentOf(ctx.playerId) : ctx.playerId;
      if (!effect.remaining.length) {
        const looked = new Set([...effect.top, ...effect.bottom]);
        const rest = state.deckOrder[deckPlayer].filter((id) => !looked.has(id));
        for (const id of looked) {
          const card = state.cards[id];
          if (card) card.revealVersion = (card.revealVersion ?? 0) + 1;
        }
        state.deckOrder[deckPlayer] = [...effect.top, ...rest, ...effect.bottom];
        executeEffects(effect.then, ctx);
        return;
      }
      executeEffects(
        [
          {
            type: "chooseOne",
            prompt: "Choose the next card and its deck position",
            options: effect.remaining.flatMap((cardId) =>
              (effect.bottomOnly ? ["bottom"] : effect.topOnly ? ["top"] : ["top", "bottom"]).map(
                (destination) => ({
                  label: `${getDefinition(state, cardId).name}: ${destination} of deck`,
                  effects: [
                    {
                      type: "orderDeckCards",
                      controller: effect.controller,
                      bottomOnly: effect.bottomOnly,
                      topOnly: effect.topOnly,
                      remaining: effect.remaining.filter((id) => id !== cardId),
                      top: destination === "top" ? [...effect.top, cardId] : effect.top,
                      bottom: destination === "bottom" ? [...effect.bottom, cardId] : effect.bottom,
                      then: effect.then,
                    },
                  ],
                }),
              ),
            ),
          },
        ],
        ctx,
      );
      return;
    }
    case "lookTopPick": {
      const window = state.deckOrder[ctx.playerId].slice(0, evaluateAmount(effect.amount, ctx));
      if (!window.length) return;
      if (effect.revealWindow) {
        for (const cardId of window) revealCard(ctx, cardId, ctx.playerId);
      }
      const destination = effect.destination ?? "hand";
      const eligible = resolveEffectTargets(state, effect.target, ctx).filter(
        (id) =>
          window.includes(id) &&
          !isMoveGuarded(
            state,
            id,
            ctx.resolvedController ?? ctx.playerId,
            destination === "topOfDeck" ? "deck" : destination,
          ),
      );
      const putRemainder = (remaining: readonly string[]): readonly AcEffect[] =>
        effect.remainderDestination === "oblivion"
          ? [
              {
                type: "resolveSelected",
                cardIds: remaining,
                effects: [
                  {
                    type: "tutor",
                    controller: "friendly",
                    target: { type: "selected", zones: ["deck"] },
                    destination: "oblivion",
                    amount: remaining.length,
                  },
                ],
              },
            ]
          : [
              {
                type: "orderDeckCards",
                bottomOnly: effect.remainderDestination !== "top",
                topOnly: effect.remainderDestination === "top",
                remaining,
                top: [],
                bottom: [],
                then: [],
              },
            ];
      const moveRemainder = (remaining: readonly string[]): readonly AcEffect[] => {
        if (!effect.mayBanishRemaining || !remaining.length) return putRemainder(remaining);
        const legal = remaining.filter((id) => !isMoveGuarded(state, id, ctx.playerId, "banished"));
        if (!legal.length) return putRemainder(remaining);
        return [
          {
            type: "chooseOne",
            duringResolution: true,
            prompt: "Banish a remaining card?",
            options: [
              ...legal.map((id) => ({
                label: "Banish " + getDefinition(state, id).name,
                cardId: id,
                effects: [
                  {
                    type: "resolveSelected",
                    cardIds: [id],
                    effects: [
                      { type: "banish", target: { type: "selected", zones: ["deck"] } },
                      ...putRemainder(remaining.filter((rest) => rest !== id)),
                    ],
                  },
                ] satisfies AcEffect[],
              })),
              { label: "Banish no card", effects: putRemainder(remaining) },
            ],
          },
        ];
      };
      const options: { label: string; effects: readonly AcEffect[] }[] = eligible.map((cardId) => ({
        label: getDefinition(state, cardId).name,
        effects: [
          {
            type: "resolveSelected",
            cardIds: [cardId],
            effects: [
              ...(effect.revealPick
                ? [{ type: "revealCards", target: { type: "selected", zones: ["deck"] } } as const]
                : []),
              {
                type: "tutor",
                controller: "friendly",
                target: { type: "selected", zones: ["deck"] },
                destination,
                enterEngaged: effect.enterEngaged,
              },
              ...(effect.losePickedPips
                ? ([
                    {
                      type: "loseHealth",
                      controller: "friendly",
                      amount: specificResourceCost(state, cardId),
                    },
                  ] satisfies AcEffect[])
                : []),
              ...moveRemainder(window.filter((id) => id !== cardId)),
            ],
          },
        ],
      }));
      if (effect.optionalPick !== false || !eligible.length)
        options.push({
          label: "Take no card",
          effects: moveRemainder(window),
        });
      if (!eligible.length) {
        executeEffects(options[0].effects, ctx);
        return;
      }
      executeEffects(
        [
          {
            type: "chooseOne",
            prompt:
              destination === "clash"
                ? "Choose a card to put into play"
                : destination === "topOfDeck"
                  ? "Choose a card to keep on top of your deck"
                  : "Choose a card to put into your hand",
            options,
          },
        ],
        ctx,
      );
      return;
    }
    case "revealTopChoice": {
      const cardId = state.deckOrder[ctx.playerId][0];
      if (!cardId) return;
      revealCard(ctx, cardId);
      executeEffects(
        [
          {
            type: "chooseOne",
            prompt: "Choose what happens to the revealed card",
            options: [
              { label: "Put it into your hand", effects: effect.take },
              { label: "Put it into Oblivion", effects: effect.decline },
            ],
          },
        ],
        { ...ctx, bindings: { ...ctx.bindings, [effect.binding]: cardId } },
      );
      return;
    }
    case "triggerVoid": {
      const card = state.cards[effect.cardId] ?? state.retiredTokens[effect.cardId];
      if (!card) return;
      const snapshot = state.pendingBanishedSnapshots[effect.cardId];
      fireTriggers(
        state,
        {
          event: "banished",
          sourceId: effect.cardId,
          eventCardId: effect.cardId,
          cardBeforeMove: snapshot?.card,
          keywordsBeforeMove: snapshot?.keywords,
        },
        { state, playerId: card.owner, sourceId: effect.cardId },
        { includeSources: [effect.cardId] },
      );
      delete state.pendingBanishedSnapshots[effect.cardId];
      return;
    }
    case "orderVoidTriggers": {
      const cardIds = effect.cardIds;
      if (cardIds.length === 0) return;
      if (cardIds.length === 1) {
        executeEffects([{ type: "triggerVoid", cardId: cardIds[0] }], ctx);
        return;
      }
      executeEffects(
        [
          {
            type: "chooseOne",
            prompt: "Choose the next Void card to resolve",
            options: cardIds.map((cardId) => ({
              label: getDefinition(state, cardId).name,
              effects: [
                { type: "triggerVoid", cardId },
                { type: "orderVoidTriggers", cardIds: cardIds.filter((id) => id !== cardId) },
              ],
            })),
          },
        ],
        ctx,
      );
      return;
    }
    case "copyAction": {
      for (const id of resolveEffectTargets(state, effect.target, ctx))
        beginActionCopy(state, id, ctx, effect.chooseNewTargets === true);
      return;
    }
    case "damageOwnController": {
      const ids = resolveEffectTargets(state, effect.target, ctx);
      const id = effect.selectedSource;
      if (!id) {
        executeEffects(
          ids.map((selectedSource) => ({ ...effect, selectedSource })),
          ctx,
        );
      } else if (ids.includes(id)) {
        const source = state.cards[id];
        executeEffects(
          [
            {
              type: "dealDamage",
              target: { type: "contender", controller: "friendly" },
              amount: effect.amount,
              damageType: "non-clash",
            },
          ],
          { state, sourceId: id, playerId: source.controller },
        );
      }
      return;
    }
    case "dealDamage": {
      let amount = evaluateAmount(effect.amount, ctx);
      // "When a Trap deals damage, it deals one additional damage": Trap
      // activations gain the bonus from active statics of their controller.
      const source = state.cards[ctx.sourceId];
      if (source && !effect.offeredIncreases) {
        const sourceDefinition = getDefinition(state, source.instanceId);
        if (sourceDefinition.cardType === "accessory" && sourceDefinition.subtype === "trap") {
          for (const view of activeStaticAbilities(state)) {
            if (
              view.ability.kind === "static" &&
              typeof view.ability.trapDamageBonus === "number" &&
              view.source.controller === source.controller
            ) {
              amount += view.ability.trapDamageBonus;
            }
          }
        }
      }
      const originalTargets = resolveEffectTargets(state, effect.target, ctx).sort((a, b) =>
        state.cards[a].controller === state.activePlayer
          ? -1
          : state.cards[b].controller === state.activePlayer
            ? 1
            : 0,
      );
      // 609.5, 609.7a. The offer belongs to each Relic's controller, even on an
      // opponent's damage event. Retain the original effect controller and amount.
      if (amount > 0 && originalTargets.length && effect.damageType === "non-clash") {
        const sources = activeStaticAbilities(state).filter(
          (view) => view.ability.sendToIncreaseNonClashDamage,
        );
        sources.sort(
          (a, b) =>
            Number(b.source.controller === state.activePlayer) -
            Number(a.source.controller === state.activePlayer),
        );
        for (const view of sources) {
          const increase = view.ability.sendToIncreaseNonClashDamage;
          const id = view.source.instanceId;
          if (
            !increase ||
            effect.offeredIncreases?.includes(id) ||
            isMoveGuarded(state, id, view.source.controller)
          )
            continue;
          const bonus =
            increase.amount +
            Number(increase.extraIfAny.some((c) => conditionMet(state, c, view.source)));
          const { state: _state, ...damageContext } = ctx;
          state.pendingChoices.push({
            id: `choice-${state.nextChoiceNumber++}`,
            kind: "option",
            sourceId: id,
            playerId: view.source.controller,
            prompt: `Send ${getDefinition(state, id).name} to Oblivion to increase non-clash damage by ${bonus}?`,
            options: [
              { id: "yes", label: "Send to Oblivion" },
              { id: "no", label: "Decline" },
            ],
            effects: [],
            damageIncrease: {
              bonus,
              amount,
              damageEffect: {
                ...effect,
                offeredIncreases: [...(effect.offeredIncreases ?? []), id],
              },
              damageContext,
            },
          });
          return;
        }
      }
      // 603.7b–c, 609.5. Consume the next event even when declined. Only the
      // original object can pay, and neither the dealer nor its controller changes.
      const targets = originalTargets.map((id) => effect.redirectedDamage?.[id] ?? id);
      if (
        amount > 0 &&
        effect.damageType === "non-clash" &&
        !sourceDamagePrevented(state, ctx.sourceId, effect.damageType)
      ) {
        for (const [index, targetId] of targets.entries()) {
          const recipient = state.cards[targetId];
          if (
            !recipient ||
            damageAmountBeforePrevention(state, targetId, amount, effect.damageType, ctx) === 0
          )
            continue;
          for (const mod of recipient.temporaryMods) {
            const redirect = mod.redirectNextNonClashDamage;
            if (!redirect) continue;
            recipient.temporaryMods = recipient.temporaryMods.filter((m) => m !== mod);
            const replacement = state.cards[redirect.sourceId];
            if (
              replacement?.zone !== "clash" ||
              replacement.controller !== redirect.playerId ||
              replacement.faceDown ||
              !replacement.ready ||
              (replacement.objectVersion ?? 0) !== redirect.version
            )
              continue;
            const { state: _state, ...damageContext } = ctx;
            state.pendingChoices.push({
              id: `choice-${state.nextChoiceNumber++}`,
              kind: "option",
              sourceId: redirect.sourceId,
              playerId: redirect.playerId,
              prompt: `Engage ${getDefinition(state, redirect.sourceId).name} to take ${amount} non-clash damage instead?`,
              options: [
                { id: "yes", label: "Engage" },
                { id: "no", label: "Decline" },
              ],
              effects: [],
              damageRedirect: {
                original: originalTargets[index],
                recipient: redirect.sourceId,
                damageEffect: {
                  ...effect,
                  amount,
                  offeredIncreases: effect.offeredIncreases ?? [],
                },
                damageContext,
              },
            });
            return;
          }
        }
      }
      const preventable = effect.unpreventable ? [] : targets;
      const prepaid = (id: string) =>
        paidPreventionAmount(effect.paidPreventionDecisions, id + ":");
      const remainder = (id: string) =>
        damageAmountBeforePrevention(state, id, amount, effect.damageType, ctx) - prepaid(id);
      for (const targetId of preventable) {
        if (sourceDamagePrevented(state, ctx.sourceId, effect.damageType)) continue;
        const { state: _state, ...damageContext } = ctx;
        if (
          offerPaidDamagePrevention(
            state,
            targetId,
            ctx.sourceId,
            effect.damageType,
            remainder(targetId),
            effect.paidPreventionDecisions,
            targetId + ":",
            { damageEffect: effect, damageContext },
          )
        )
          return;
      }
      for (const targetId of preventable) {
        if (sourceDamagePrevented(state, ctx.sourceId, effect.damageType)) continue;
        let remainingAmount = remainder(targetId);
        if (remainingAmount <= 0) continue;
        const preventions = fullDamagePreventions(state, targetId, effect.damageType);
        const finite = finiteDamagePreventions(state, targetId, effect.damageType);
        const shared =
          targets.length === 1
            ? state.sharedDamageBarriers
                .filter(
                  (barrier) =>
                    barrier.remaining > 0 &&
                    sharedBarrierApplies(state, barrier, effect.damageType, ctx.sourceId),
                )
                .map((barrier) => ({
                  id: barrier.id,
                  label: `${getDefinition(state, barrier.sourceId).name}: prevent next ${barrier.remaining} ${barrier.damageType} damage`,
                  barrier,
                }))
            : [];
        const fullBonus = preventions.some(
          (entry) =>
            entry.mod?.preventedDamageStatBonus ||
            entry.mod?.preventionSource ||
            entry.view?.ability.preventDamage?.detachSource ||
            entry.view?.ability.preventDamage?.diminishDamage,
        );
        const sharedScopes = new Set(
          shared.map(({ barrier }) =>
            JSON.stringify([
              barrier.controller,
              barrier.damageType,
              barrier.source ?? null,
              barrier.expires,
            ]),
          ),
        );
        const mixedShared =
          shared.length > 0 &&
          (finite.length > 0 || preventions.length > 0 || sharedScopes.size > 1);
        const mixedFinite =
          finite.length > 0 &&
          (preventions.length > 0 || new Set(finite.map((entry) => entry.scope)).size > 1);
        if (!fullBonus && !mixedShared && !mixedFinite) continue;
        const selected = effect.preventionSelections?.[targetId] ?? [];
        for (const id of selected) {
          if (preventions.some((entry) => entry.id === id)) {
            remainingAmount = 0;
            break;
          }
          const entry = [...finite, ...shared].find((entry) => entry.id === id);
          if (entry) remainingAmount -= Math.min(remainingAmount, entry.barrier.remaining);
        }
        if (remainingAmount <= 0) continue;
        const candidates = [
          ...preventions,
          ...[...finite, ...shared].filter((entry) => !selected.includes(entry.id)),
        ];
        if (candidates.length < 2) continue;
        if (
          !preventions.length &&
          candidates.reduce(
            (sum, entry) => sum + ("barrier" in entry ? entry.barrier.remaining : 0),
            0,
          ) <= remainingAmount
        )
          continue;
        const { state: _state, ...damageContext } = ctx;
        executeEffects(
          [
            {
              type: "chooseOne",
              prompt: "Choose the damage prevention effect",
              options: candidates.map((entry) => ({
                label: entry.label,
                effects: [
                  {
                    ...effect,
                    preventionSelections: {
                      ...effect.preventionSelections,
                      [targetId]: [...selected, entry.id],
                    },
                  },
                ],
              })),
            },
          ],
          ctx,
        );
        const choiceIndex = state.pendingChoices.length - 1;
        const choice = state.pendingChoices[choiceIndex];
        if (choice?.kind === "modal")
          state.pendingChoices[choiceIndex] = {
            ...choice,
            playerId: state.cards[targetId].controller,
            damageContext,
          };
        return;
      }
      // A single damage instruction deals to its recipients simultaneously.
      // Record every allocation before spending any barrier or dealing damage.
      const sharedAllocations = { ...effect.sharedBarrierAllocations };
      const incoming: Record<string, number> = {};
      for (const targetId of preventable) {
        if (
          sourceDamagePrevented(state, ctx.sourceId, effect.damageType) ||
          prepaid(targetId) === Infinity ||
          isDamagePrevented(state, targetId, effect.damageType)
        )
          continue;
        let remaining = Math.max(0, remainder(targetId));
        for (const { barrier } of finiteDamagePreventions(state, targetId, effect.damageType))
          remaining = Math.max(0, remaining - barrier.remaining);
        if (remaining > 0) incoming[targetId] = remaining;
      }
      for (const barrier of state.sharedDamageBarriers) {
        if (
          barrier.remaining <= 0 ||
          !sharedBarrierApplies(state, barrier, effect.damageType, ctx.sourceId)
        )
          continue;
        const available = Object.entries(incoming).filter(([, value]) => value > 0);
        const totalIncoming = available.reduce((sum, [, value]) => sum + value, 0);
        const total = Math.min(barrier.remaining, totalIncoming);
        if (total <= 0) continue;
        if (!sharedAllocations[barrier.id]) {
          if (available.length > 1 && total < totalIncoming) {
            const { state: _state, ...damageContext } = ctx;
            state.pendingChoices.push({
              id: `choice-${state.nextChoiceNumber++}`,
              kind: "division",
              playerId: barrier.controller,
              sourceId: barrier.sourceId,
              prompt: "Allocate shared damage prevention among the recipients",
              total,
              candidates: available.map(([id]) => id),
              maxTargets: available.length,
              sharedPrevention: {
                barrierId: barrier.id,
                targetAmounts: { ...incoming },
                damageEffect: { ...effect, sharedBarrierAllocations: sharedAllocations },
                damageContext,
              },
            });
            return;
          }
          const allocation: Record<string, number> = {};
          let left = total;
          for (const [id, value] of available) {
            const prevented = Math.min(left, value);
            if (prevented > 0) allocation[id] = prevented;
            left -= prevented;
          }
          sharedAllocations[barrier.id] = allocation;
        }
        for (const [id, prevented] of Object.entries(sharedAllocations[barrier.id]))
          incoming[id] = Math.max(0, (incoming[id] ?? 0) - prevented);
      }
      let dealt = 0;
      let defeatedId: string | undefined;
      // Collect the first actual defeat of each player's Clash cards per
      // instruction. Damage already on a card does not qualify a later defeat.
      const damagedControllers =
        effect.damageType === "non-clash" ? new Set<PlayerId>() : undefined;
      const deferred: Record<string, number> = {};
      let defeatCount = 0;
      for (const targetId of targets) {
        if (!effect.unpreventable && prepaid(targetId) === Infinity) continue;
        const defenseBefore = effectiveDefense(state, targetId);
        const targetDealt = applyDamage(state, targetId, amount, effect.damageType, ctx, {
          unpreventable: effect.unpreventable,
          prepaidPrevention: prepaid(targetId),
          remainsUntilNextClashEnds: effect.remainsUntilNextClashEnds,
          preventionOrder: effect.preventionSelections?.[targetId],
          sharedBarrierAllocation:
            targets.length === 1
              ? undefined
              : Object.fromEntries(
                  Object.entries(sharedAllocations).map(([id, allocation]) => [
                    id,
                    allocation[targetId] ?? 0,
                  ]),
                ),
        });
        dealt += targetDealt;
        // A later damage-triggered modifier cannot prevent or be credited
        // with the defeat caused by this instruction (603.3b, 706.5).
        const lethalDamage = targetDealt > 0 && targetDealt >= defenseBefore;
        const watching = effect.damageType === "non-clash" && !!state.nextNonClashDefeat?.length;
        if (effect.banishDefeated || ((effect.thenIfDefeated || watching) && lethalDamage)) {
          const newlyDefeated = defeatIfLethal(
            state,
            targetId,
            effect.banishDefeated ? "banished" : "oblivion",
            lethalDamage ? damagedControllers : undefined,
          );
          if (lethalDamage && newlyDefeated) {
            defeatCount++;
            defeatedId ??= targetId;
            if (watching) {
              for (const delayed of state.nextNonClashDefeat ?? []) {
                const text = "The next time a card is defeated by non-clash damage this turn";
                state.pendingTriggers.push({
                  id: `trigger-${state.nextStandbyNumber++}`,
                  controller: delayed.controller,
                  sourceId: delayed.sourceId,
                  text,
                  ability: {
                    kind: "triggered",
                    text,
                    trigger: { event: "defeated" },
                    effects: delayed.effects,
                  },
                  context: {
                    playerId: delayed.controller,
                    resolvedController: delayed.controller,
                    sourceId: delayed.sourceId,
                    eventCardId: targetId,
                    eventCardObjectVersion: state.cards[targetId].objectVersion,
                  },
                });
              }
              delete state.nextNonClashDefeat;
            }
          }
        } else if (
          damagedControllers &&
          lethalDamage &&
          defenseBefore > 0 &&
          state.cards[targetId]?.zone === "clash"
        ) {
          deferred[targetId] = state.cards[targetId].objectVersion ?? 0;
        }
      }
      // Do not accelerate 706. The damaged card can still provide static
      // effects during the rest of the resolving card (603.3b).
      if (Object.keys(deferred).length) (state.lethalNonClashBatches ??= []).push(deferred);
      if (dealt >= (effect.minimumDealt ?? 1)) executeEffects(effect.thenIfDealt ?? [], ctx);
      if (
        dealt > 0 &&
        defeatedId &&
        effect.thenIfDefeated &&
        defeatCount >= (effect.minimumDefeats ?? 1)
      ) {
        state.pendingTriggers.push({
          id: `trigger-${state.nextStandbyNumber++}`,
          controller: ctx.playerId,
          sourceId: ctx.sourceId,
          text: "Resolve the delayed effect after damage defeats a Clash card.",
          ability: {
            kind: "triggered",
            text: "If that Clash card is defeated by this effect",
            trigger: { event: "defeated" },
            effects: effect.thenIfDefeated,
          },
          context: defeatContext(ctx, defeatedId, effect.thenIfDefeated),
        });
      }
      return;
    }
    case "draw": {
      const players = effect.target
        ? effectTargetPlayers(state, effect.target, ctx)
        : playerIdsFor(ctx, effect.controller);
      players.sort((a, b) => (a === state.activePlayer ? -1 : b === state.activePlayer ? 1 : 0));
      const amount = Math.max(0, evaluateAmount(effect.amount, ctx));
      if (!amount || !players.length) return;
      const anchor = ctx.friendlyAnchor ?? ctx.resolvedController ?? ctx.playerId;
      if (players.length > 1 || amount > 1) {
        executeEffects(
          players.flatMap((player) =>
            Array.from(
              { length: amount },
              (): AcEffect => ({
                ...effect,
                amount: 1,
                target: { type: "player", controller: player === anchor ? "friendly" : "opponent" },
              }),
            ),
          ),
          ctx,
        );
        return;
      }
      const playerId = players[0];
      const inDrawStep =
        effect.duringDrawStep || (state.phase.name === "expansion" && state.phase.step === "draw");
      if (
        Object.values(state.drawsRestrictedUntil ?? {}).some(Boolean) &&
        (!inDrawStep || playerId !== state.activePlayer)
      ) {
        logMove(state, {
          type: "effect.prevent",
          playerId,
          public: true,
          message: "Cards can only be drawn during your Draw Step.",
        });
        return;
      }
      if (inDrawStep) {
        const replacements = activeStaticAbilities(state).filter(
          (view) =>
            (view.source.controller === playerId && view.ability.expansionDrawReplacement) ||
            (effect.duringDrawStep && view.ability.normalDrawToHandSize !== undefined),
        );
        if (replacements.length) {
          executeEffects(
            [
              {
                type: "chooseOne",
                prompt: "Choose the replacement for this Draw Step draw",
                options: replacements.map((view) => ({
                  label: getDefinition(state, view.source.instanceId).name,
                  effects:
                    view.ability.normalDrawToHandSize !== undefined
                      ? [{ type: "drawToHandSize", size: view.ability.normalDrawToHandSize }]
                      : [
                          {
                            type: "resolveDrawReplacement",
                            sourceId: view.source.instanceId,
                            effects: view.ability.expansionDrawReplacement ?? [],
                          },
                        ],
                })),
              },
            ],
            { ...ctx, playerId },
          );
          return;
        }
      } else {
        const effectController =
          ctx.resolvedController ?? state.cards[ctx.sourceId]?.controller ?? ctx.playerId;
        const tax =
          effectController === playerId
            ? activeStaticAbilities(state).find(
                (view) =>
                  view.source.controller !== playerId &&
                  view.ability.drawCostForOpponent &&
                  !effect.paidDrawTaxSources?.includes(view.source.instanceId),
              )
            : undefined;
        if (tax?.ability.drawCostForOpponent) {
          executeEffects(
            [
              {
                type: "optional",
                prompt: `Pay one resource to draw a card (${getDefinition(state, tax.source.instanceId).name})?`,
                cost: { kind: "resources", cost: tax.ability.drawCostForOpponent },
                effects: [
                  {
                    ...effect,
                    paidDrawTaxSources: [
                      ...(effect.paidDrawTaxSources ?? []),
                      tax.source.instanceId,
                    ],
                  },
                ],
              },
            ],
            { ...ctx, playerId, friendlyAnchor: anchor },
          );
          return;
        }
      }
      drawCards(state, playerId, 1);
      return;
    }
    case "useDefenseForClashDamage": {
      if (!state.clash && !effect.untilEndOfTurn) return;
      for (const id of resolveEffectTargets(state, effect.target, ctx)) {
        if (
          effect.untilEndOfTurn ||
          (effect.attacking ? state.clash?.attackerId === id : isClashDefender(state, id))
        )
          state.cards[id].temporaryMods.push({
            useDefenseForClashDamage: true,
            expires: effect.untilEndOfTurn ? "endOfTurn" : "endOfClash",
          });
      }
      return;
    }
    case "shuffleAfterDefeat": {
      const defeat = state.pendingDefeats.find((d) => d.cardId === ctx.sourceId);
      if (defeat) defeat.shuffleAfterDefeat = true;
      return;
    }
    case "returnEngagedAfterDefeat": {
      const defeat = state.pendingDefeats.find((d) => d.cardId === ctx.sourceId);
      if (defeat) defeat.returnEngaged = true;
      return;
    }
    case "restrictDrawsToDrawSteps":
      (state.drawsRestrictedUntil ??= {})[ctx.playerId] = true;
      return;
    case "drawToHandSize": {
      // Only replace the normal draw. Draws still fire individual events (118.2).
      const held = Object.values(state.cards).filter(
        (card) => card.controller === ctx.playerId && card.zone === "hand",
      ).length;
      drawCards(state, ctx.playerId, Math.max(0, effect.size - held));
      return;
    }
    case "resolveDrawReplacement": {
      const source = state.cards[effect.sourceId];
      if (source)
        executeEffects(effect.effects, {
          ...ctx,
          playerId: source.controller,
          resolvedController: source.controller,
          friendlyAnchor: source.controller,
          sourceId: source.instanceId,
        });
      return;
    }
    case "extraTurn": {
      // Additional turns execute before the normal opponent turn.
      for (const playerId of playerIdsFor(ctx, effect.controller))
        state.extraTurns.unshift(playerId);
      logMove(state, {
        type: "effect.extraTurn",
        message: "An additional turn is scheduled after this turn.",
        public: true,
      });
      return;
    }
    case "grantOnNextWeapon": {
      (state.nextWeaponGrants ??= []).push({
        playerId: ctx.playerId,
        sourceId: ctx.sourceId,
        effect,
      });
      return;
    }
    case "grantNextEntry": {
      (state.nextEntryGrants ??= []).push({
        playerId: ctx.playerId,
        sourceId: ctx.sourceId,
        grant: effect,
      });
      return;
    }
    case "grantNamedManifest": {
      const grants = (state.namedManifestThisTurn ??= {});
      const names = (grants[ctx.playerId] ??= []);
      for (const id of resolveEffectTargets(state, effect.target, ctx)) {
        const name = getDefinition(state, id).name.toLowerCase();
        if (!names.includes(name)) names.push(name);
      }
      return;
    }
    case "finishVictoryResolution": {
      (state.resolvedVictoryThisTurn ??= {})[ctx.playerId] = true;
      return;
    }
    case "finishAmbushResolution":
      fireTriggers(
        state,
        {
          event: "ambushResolved",
          sourceId: ctx.sourceId,
          eventCardId: ctx.sourceId,
          effectController: ctx.playerId,
        },
        ctx,
      );
      return;
    case "finishWrathResolution": {
      fireTriggers(
        state,
        { event: "wrathResolved", sourceId: ctx.sourceId, effectController: ctx.playerId },
        ctx,
      );
      const resolved = (state.resolvedWrathThisTurn ??= {});
      if (resolved[ctx.playerId]) return;
      resolved[ctx.playerId] = true;
      fireTriggers(
        state,
        { event: "firstWrathResolved", sourceId: ctx.sourceId, effectController: ctx.playerId },
        ctx,
      );
      return;
    }
    case "wrath": {
      const cost = initialResourceCost(state, ctx.sourceId);
      const bonus = wrathCostBonus(state);
      const candidates = Object.values(state.cards).filter(
        (card) =>
          card.controller === ctx.playerId &&
          card.zone === "hand" &&
          (() => {
            const definition = getDefinition(state, card.instanceId);
            return definition.cardType === "clash" && matchesAffiliation(definition, ["dragon"]);
          })() &&
          initialResourceCost(state, card.instanceId) + bonus > cost,
      );
      if (effect.cardId) {
        const card = candidates.find((card) => card.instanceId === effect.cardId);
        if (!card) return;
        revealCard(ctx, card.instanceId, ctx.playerId);
        fireTriggers(
          state,
          { event: "revealedForWrath", sourceId: card.instanceId, eventCardId: card.instanceId },
          { ...ctx, sourceId: card.instanceId },
          { includeSources: [card.instanceId] },
        );
        executeEffects(
          [{ type: "returnToDeckBottom", target: { type: "selected", zones: ["hand"] } }],
          { ...ctx, selectedCardIds: [card.instanceId] },
        );
        executeEffects([...effect.effects, { type: "finishWrathResolution" }], ctx);
        return;
      }
      if (!candidates.length) {
        executeEffects(effect.otherwise ?? [], ctx);
        return;
      }
      executeEffects(
        [
          {
            type: "chooseOne",
            prompt: "Wrath: reveal a higher-cost Dragon from hand",
            options: [
              ...candidates.map((card) => ({
                label: getDefinition(state, card.instanceId).name,
                effects: [{ ...effect, cardId: card.instanceId }],
              })),
              { label: "Decline Wrath", effects: effect.otherwise ?? [] },
            ],
          },
        ],
        ctx,
      );
      return;
    }
    case "diminishPick": {
      if (!effect.cardIds) {
        const ids = state.deckOrder[ctx.playerId].slice(0, effect.amount);
        executeEffects(
          [
            { type: "diminish", controller: "friendly", amount: effect.amount },
            { ...effect, cardIds: ids },
          ],
          ctx,
        );
        return;
      }
      const candidates = effect.cardIds.filter(
        (id) => state.cards[id]?.zone === "oblivion" && !state.cards[id].tokenLeftPlay,
      );
      if (!candidates.length || effect.pick < 1) return;
      executeEffects(
        [
          {
            type: "chooseOne",
            prompt: "Put one card diminished this way into your hand",
            options: candidates.map((id) => ({
              label: getDefinition(state, id).name,
              effects: [
                {
                  type: "resolveSelected",
                  cardIds: [id],
                  effects: [
                    { type: "returnToHand", target: { type: "selected", zones: ["oblivion"] } },
                  ],
                },
              ],
            })),
          },
        ],
        ctx,
      );
      return;
    }
    case "turnFaceUp": {
      const id = resolveEffectTargets(state, effect.target, ctx)[0];
      if (!id || !state.cards[id]?.faceDown) return;
      const card = state.cards[id];
      card.faceDown = false;
      revealCard(ctx, id, ctx.playerId);
      return {
        ...(effect.bind ? { [effect.bind]: id } : {}),
        ...(effect.bindOwner ? { [effect.bindOwner]: card.owner } : {}),
      };
    }
    case "shuffleIntoOwnerDecks": {
      const targets = resolveEffectTargets(state, effect.target, ctx);
      // 605.2h: a single effect with a declared target set cannot partially
      // resolve after one of those targets becomes illegal. Movement guards
      // are checked separately below; they do not invalidate a legal target.
      if (
        effect.target.type === "selected" &&
        effect.target.selector &&
        targets.length !== (ctx.selectedCardIds?.length ?? 0)
      )
        return;
      const owners = new Set<PlayerId>();
      for (const id of targets) {
        const card = state.cards[id];
        if (
          !card ||
          (effect.target.type !== "answeredTargets" && card.zone !== "oblivion") ||
          card.zone === "contender" ||
          isMoveGuarded(state, id, ctx.playerId, "deck")
        )
          continue;
        owners.add(card.owner);
        moveCardToZone(state, id, "deck", card.owner);
        if (card.zone === "deck" && !card.tokenLeftPlay) state.deckOrder[card.owner].push(id);
      }
      for (const player of owners)
        executeEffects(
          [{ type: "shuffleDeck", controller: player === ctx.playerId ? "friendly" : "opponent" }],
          ctx,
        );
      return;
    }
    case "gainHealth": {
      const amount = evaluateAmount(effect.amount, ctx);
      if (effect.target) {
        for (const contenderId of resolveEffectTargets(state, effect.target, ctx)) {
          const controller = state.cards[contenderId]?.controller;
          if (controller) gainContenderHealth(state, controller, amount, ctx.sourceId);
        }
      } else {
        for (const playerId of playerIdsFor(ctx, effect.controller)) {
          gainContenderHealth(state, playerId, amount, ctx.sourceId);
        }
      }
      return;
    }
    case "loseHealth": {
      const amount = evaluateAmount(effect.amount, ctx);
      const players = effect.target
        ? resolveEffectTargets(state, effect.target, ctx).flatMap((id) =>
            state.cards[id] ? [state.cards[id].controller] : [],
          )
        : playerIdsFor(ctx, effect.controller);
      loseContenderHealthBatch(state, players, amount, ctx.sourceId);
      for (const playerId of new Set(players))
        logMove(state, {
          playerId,
          type: "effect.health",
          public: true,
          message: `${getDefinition(state, state.players[playerId].contenderId).name} loses ${amount} health, now ${state.players[playerId].health}.`,
        });
      return;
    }
    case "switchStats": {
      if (effect.duration === "endOfClash" && !state.clash) return;
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        const card = state.cards[targetId];
        if (!card) continue;
        const attack = effectiveAttack(state, targetId);
        const defense = effectiveDefense(state, targetId);
        card.temporaryMods.push({
          attack: defense,
          defense: attack,
          setAttack: true,
          setDefense: true,
          expires: effect.duration,
          ...(effect.duration === "endOfNextClashThisTurn" || effect.duration === "endOfNextClash"
            ? { skipCurrentClash: state.clash !== null }
            : {}),
          ...(effect.duration === "startOfGrantedNextTurn" ||
          effect.duration === "endOfGrantedNextTurn"
            ? { grantedBy: ctx.playerId }
            : {}),
        });
      }
      return;
    }
    case "modifyStats": {
      // Rule 504.8: the current Clash duration has already ended.
      if (effect.duration === "endOfClash" && !state.clash) return;
      // Count-based stat amounts resolve once, when the modification is
      // applied; constants (and counter-scaled statics) stay as authored.
      const resolveValue = (value: AcStatModAmount | undefined): number => {
        if (value === undefined) return 0;
        if (typeof value === "number") return value;
        if (value.type === "defeatedOrSentClashTokens")
          return (state.defeatedOrSentClashTokensThisTurn ?? []).filter(
            (name) => name === value.name,
          ).length;
        if (value.type === "declaredX") return (ctx.xValue ?? 0) * (value.times ?? 1);
        if (value.type === "countersRemovedCount") return ctx.countersRemovedCount ?? 0;
        if (value.type === "drawnAtPlay") return ctx.drawnAtPlay ?? 0;
        if (value.type === "attacksDeclaredThisTurn") {
          return state.attacksDeclaredByPlayer[ctx.playerId] ?? 0;
        }
        if (value.type === "playedThisTurn") {
          return state.cardsPlayedThisTurn[ctx.playerId][value.cardType] ?? 0;
        }
        if (value.type === "discardedCount") {
          return Math.floor((ctx.discardedCount ?? 0) * (value.times ?? 1));
        }
        if (value.type === "chosenCount") {
          return ctx.chosenCount ?? 0;
        }
        if (value.type === "createdTokenCount") return ctx.createdTokenCount ?? 0;
        if (value.type === "movedCount") {
          return Math.floor((ctx.movedCount ?? 0) * (value.times ?? 1));
        }
        if (value.type === "boundProperty") {
          return evaluateAmount(value, ctx) * (value.times ?? 1);
        }
        if (value.type === "sumProperty") {
          // "an amount equal to the total attack power of all cards
          // obstructing it": the live property summed across the selector.
          return resolveEffectTargets(state, value.target, ctx).reduce(
            (total, targetId) =>
              total +
              (value.property === "attack"
                ? effectiveAttack(state, targetId)
                : effectiveDefense(state, targetId)),
            0,
          );
        }
        if (value.type === "targetPrintedCost" || value.type === "targetCounters") {
          // Resolved per target in resolveFor; a bare call yields 0.
          return 0;
        }
        return Math.floor(
          resolveEffectTargets(state, value.target, ctx).length * (value.times ?? 1),
        );
      };
      const resolveFor = (targetId: string, value: AcStatModAmount | undefined): number => {
        if (typeof value === "object" && value.type === "targetCounters") {
          return (state.cards[targetId].counters[value.counter] ?? 0) * (value.times ?? 1);
        }
        if (
          value !== undefined &&
          typeof value !== "number" &&
          value.type === "targetPrintedCost"
        ) {
          // "-ATK/-DEF equal to its printed cost": negated per target.
          const definition = getDefinition(state, targetId);
          return definition.cardType === "contender" ? 0 : -definition.cost.total;
        }
        return resolveValue(value);
      };
      // Resolve a shared value once, before applying it to any recipient.
      // In particular a card which boosts the team by its own defense
      // must not use its new defense for the second member of that team.
      const attackSnapshot =
        typeof effect.attack === "object" && effect.attack.type === "sumProperty"
          ? resolveValue(effect.attack)
          : undefined;
      const defenseSnapshot =
        typeof effect.defense === "object" && effect.defense.type === "sumProperty"
          ? resolveValue(effect.defense)
          : undefined;
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        const target = state.cards[targetId];
        if (!target) continue;
        const defenseBefore = effectiveDefense(state, targetId);
        const fortitude = effectiveKeywords(state, targetId).includes("fortitude");
        const skipReduction = fortitude && target.controller !== ctx.playerId;
        const attack = attackSnapshot ?? resolveFor(targetId, effect.attack);
        const defense = defenseSnapshot ?? resolveFor(targetId, effect.defense);
        const preventIncrease = clashStatIncreasesPrevented(state, targetId);
        target.temporaryMods.push({
          attack:
            (skipReduction && attack < 0) || (preventIncrease && attack > 0 && !effect.setAttack)
              ? 0
              : attack,
          defense:
            (skipReduction && defense < 0) || (preventIncrease && defense > 0 && !effect.setDefense)
              ? 0
              : defense,
          ...(effect.setAttack ? { setAttack: true } : {}),
          ...(effect.setDefense ? { setDefense: true } : {}),
          expires:
            effect.duration === "endOfClashOrTurn"
              ? state.clash
                ? "endOfClash"
                : "endOfTurn"
              : effect.duration,
          ...(effect.duration === "endOfNextClashThisTurn" || effect.duration === "endOfNextClash"
            ? { skipCurrentClash: state.clash !== null }
            : {}),
          ...(effect.duration === "startOfGrantedNextTurn" ||
          effect.duration === "endOfGrantedNextTurn"
            ? { grantedBy: ctx.playerId }
            : {}),
        });
        if (
          effect.thenIfDefeated &&
          defenseBefore > 0 &&
          effectiveDefense(state, targetId) <= 0 &&
          defeatIfLethal(state, targetId)
        ) {
          state.pendingTriggers.push({
            id: `trigger-${state.nextStandbyNumber++}`,
            controller: ctx.playerId,
            sourceId: ctx.sourceId,
            text: "Resolve the follow-up after the stat modification defeats a Clash card.",
            ability: {
              kind: "triggered",
              text: "If that Clash card is defeated by this effect",
              trigger: { event: "defeated" },
              effects: effect.thenIfDefeated,
            },
            context: defeatContext(ctx, targetId, effect.thenIfDefeated),
          });
        }
      }
      return;
    }
    case "stripKeyword": {
      if (effect.duration === "endOfClash" && !state.clash) return;
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        const mayLose = canLoseAbilities(state, targetId);
        state.cards[targetId]?.temporaryMods.push({
          ...(mayLose
            ? { stripKeyword: effect.keyword }
            : keywordGainProhibitionSnapshot(state, targetId, effect.keyword)),
          expires: effect.duration,
          ...(effect.duration === "endOfNextClashThisTurn" || effect.duration === "endOfNextClash"
            ? { skipCurrentClash: state.clash !== null }
            : {}),
          ...(effect.duration === "startOfGrantedNextTurn" ||
          effect.duration === "endOfGrantedNextTurn"
            ? { grantedBy: ctx.playerId }
            : {}),
        });
        logMove(state, {
          type: "effect.stripKeyword",
          playerId: ctx.playerId,
          message: `${getDefinition(state, targetId).name} ${mayLose ? `loses ${effect.keyword} and ` : ""}can't gain ${effect.keyword} ${effect.duration === "endOfTurn" ? "until end of turn" : "while this effect lasts"}.`,
          public: true,
        });
      }
      return;
    }
    case "copyKeywords": {
      const targetId = resolveEffectTargets(state, effect.target, ctx)[0];
      if (!targetId) return;
      const keywords = effectiveKeywords(state, targetId);
      const grants = keywords.map(
        (keyword): AcEffect => ({
          type: "gainKeyword",
          target: { type: "source", zones: ["clash"] },
          keyword,
          duration: effect.duration,
          ...(isNumberedKeyword(keyword) ? { value: keywordValue(state, targetId, keyword) } : {}),
        }),
      );
      executeEffects(grants, ctx);
      return;
    }
    case "gainKeyword": {
      // Rule 504.8: the current Clash duration has already ended.
      if (effect.duration === "endOfClash" && !state.clash) return;
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        if (keywordGainProhibited(state, targetId, effect.keyword)) continue;
        state.cards[targetId]?.temporaryMods.push({
          keyword: effect.keyword,
          ...(effect.untilAttacked ? { untilAttacked: true } : {}),
          ...(effect.value !== undefined ? { keywordValue: effect.value } : {}),
          expires: effect.duration,
          ...(effect.duration === "endOfNextClashThisTurn" || effect.duration === "endOfNextClash"
            ? { skipCurrentClash: state.clash !== null }
            : {}),
          ...(effect.duration === "startOfGrantedNextTurn" ||
          effect.duration === "endOfGrantedNextTurn"
            ? { grantedBy: ctx.playerId }
            : {}),
        });
      }
      return;
    }
    case "sendAfterClash": {
      if (!state.clash) return;
      for (const id of resolveEffectTargets(state, effect.target, ctx)) {
        const card = state.cards[id];
        if (
          card?.zone === "clash" &&
          (getDefinition(state, id).cardType === "clash" ||
            (id === ctx.sourceId && isAttachedEmpowerment(state, card)))
        ) {
          card.sendAfterClash = { sourceId: ctx.sourceId, playerId: ctx.playerId };
          logMove(state, {
            type: "effect.sendAfterClash",
            message: `${getDefinition(state, id).name} will be sent to Oblivion after this clash.`,
            public: true,
          });
        }
      }
      return;
    }
    case "eachPlayerBanishDraw": {
      const progress = effect.playersChosen ?? 0;
      const selected = effect.chosenCardIds ?? [];
      const controller = ctx.resolvedController ?? ctx.playerId;
      const order = [state.activePlayer, opponentOf(state.activePlayer)];
      if (progress >= order.length) {
        const eligible = selected.filter((id) => {
          const card = state.cards[id];
          return (
            card &&
            card.zone === "oblivion" &&
            !card.tokenLeftPlay &&
            getDefinition(state, id).cardType === "clash" &&
            !isMoveGuarded(state, id, controller, "banished")
          );
        });
        executeEffects([{ type: "banish", target: { type: "selected", zones: ["oblivion"] } }], {
          ...ctx,
          playerId: controller,
          resolvedController: controller,
          friendlyAnchor: controller,
          selectedCardIds: eligible,
        });
        const draws: AcEffect[] = order.map((player) => {
          const amount = eligible.filter(
            (id) => state.cards[id]?.zone === "banished" && state.cards[id]?.owner === player,
          ).length;
          return {
            type: "draw",
            controller: player === controller ? "friendly" : "opponent",
            amount,
          };
        });
        executeEffects(draws, {
          ...ctx,
          playerId: controller,
          resolvedController: controller,
          friendlyAnchor: controller,
        });
        return;
      }
      const chooser = order[progress];
      const candidates = Object.values(state.cards).filter(
        (card) =>
          card.owner === chooser &&
          card.zone === "oblivion" &&
          !card.tokenLeftPlay &&
          !selected.includes(card.instanceId) &&
          getDefinition(state, card.instanceId).cardType === "clash" &&
          !isMoveGuarded(state, card.instanceId, controller, "banished"),
      );
      if (!candidates.length) {
        executeEffects([{ ...effect, playersChosen: progress + 1 }], ctx);
        return;
      }
      executeEffects(
        [
          {
            type: "chooseOne",
            prompt: "Choose Clash cards to banish, or finish",
            options: [
              ...candidates.map((card) => ({
                label: getDefinition(state, card.instanceId).name,
                cardId: card.instanceId,
                effects: [{ ...effect, chosenCardIds: [...selected, card.instanceId] }],
              })),
              { label: "Done", effects: [{ ...effect, playersChosen: progress + 1 }] },
            ],
          },
        ],
        { ...ctx, playerId: chooser, resolvedController: controller, friendlyAnchor: chooser },
      );
      return;
    }
    case "eachPlayerSendClash": {
      const progress = effect.playersChosen ?? 0;
      const selected = effect.chosenCardIds ?? [];
      const controller = ctx.resolvedController ?? ctx.playerId;
      if (progress >= 2) {
        executeEffects(
          [{ type: "sendToOblivion", target: { type: "selected", zones: ["clash"] } }],
          {
            ...ctx,
            playerId: controller,
            resolvedController: controller,
            friendlyAnchor: controller,
            selectedCardIds: selected,
          },
        );
        return;
      }
      const chooser = progress === 0 ? state.activePlayer : opponentOf(state.activePlayer);
      const candidates = Object.values(state.cards)
        .filter(
          (card) =>
            card.controller === chooser &&
            card.zone === "clash" &&
            !card.faceDown &&
            getDefinition(state, card.instanceId).cardType === "clash" &&
            !isMoveGuarded(state, card.instanceId, controller),
        )
        .map((card) => card.instanceId);
      if (candidates.length <= 1) {
        executeEffects(
          [{ ...effect, playersChosen: progress + 1, chosenCardIds: [...selected, ...candidates] }],
          ctx,
        );
        return;
      }
      executeEffects(
        [
          {
            type: "chooseOne",
            prompt: "Choose a Clash card you control to send to Oblivion",
            options: candidates.map((cardId) => ({
              label: getDefinition(state, cardId).name,
              effects: [
                { ...effect, playersChosen: progress + 1, chosenCardIds: [...selected, cardId] },
              ],
            })),
          },
        ],
        { ...ctx, playerId: chooser, resolvedController: controller, friendlyAnchor: chooser },
      );
      return;
    }
    case "empower": {
      const id = resolveEffectTargets(
        state,
        effect.attachment ?? { type: "source", zones: ["standby"] },
        ctx,
      )[0];
      const hostId = resolveEffectTargets(state, effect.target, ctx)[0];
      const card = state.cards[id],
        host = state.cards[hostId];
      if (
        !card ||
        card.isActionCopy ||
        !host ||
        !isInPlayZone(host) ||
        id === hostId ||
        isAttachedEmpowerment(state, host)
      )
        return;
      const face = getDefinition(state, id);
      if (face.cardType !== "action" || face.subtype !== "empowerment") return;
      if (effect.attachment && !isAttachedEmpowerment(state, card)) return;
      const hostDef = getDefinition(state, hostId);
      if (effect.relicBecomesClash) {
        if (hostDef.cardType !== "accessory" || hostDef.subtype !== "relic") return;
        host.empoweredClash = true;
        host.zone = "clash";
      }
      // Track on the battlefield as an Action. No Weapon slot is used.
      if (card.zone === "standby") {
        moveCardToZone(state, id, "clash", ctx.playerId);
        card.enteredPlayOnTurn = state.turnNumber;
        card.ready = true;
      }
      card.attachedTo = hostId;
      logMove(state, {
        type: "effect.empower",
        playerId: ctx.playerId,
        public: true,
        message: `${face.name} attaches to ${hostDef.name}.`,
      });
      fireTriggers(
        state,
        { event: "attached", sourceId: id, eventCardId: id },
        { state, playerId: card.controller, sourceId: id },
      );
      return;
    }
    case "endEmpowerment": {
      const id = resolveEffectTargets(state, effect.attachment ?? { type: "source" }, ctx)[0];
      const card = state.cards[id];
      if (!card || !isAttachedEmpowerment(state, card)) return;
      moveCardToZone(
        state,
        id,
        effect.destination === "bottomOfDeck" ? "deck" : effect.destination,
        card.controller,
        "empowerment",
      );
      if (effect.destination === "bottomOfDeck" && card.zone === "deck")
        state.deckOrder[card.owner].push(id);
      return;
    }
    case "attachGraft": {
      const ids = resolveEffectTargets(state, effect.card, ctx);
      const hosts = resolveEffectTargets(
        state,
        { type: "card", zones: ["clash"], cardTypes: ["clash"] },
        ctx,
      );
      const options: { label: string; effects: AcEffect[] }[] = [];
      const bonus = (id: string) => {
        if (effect.bonus)
          executeEffects(
            [
              {
                type: "modifyStats",
                target: { type: "selected", zones: ["clash"] },
                ...effect.bonus,
                duration: "endOfTurn",
              },
            ],
            { ...ctx, selectedCardIds: [id] },
          );
      };
      for (const cardId of ids) {
        const card = state.cards[cardId];
        if (
          !card ||
          card.zone !== "clash" ||
          card.faceDown ||
          card.attachedTo ||
          getDefinition(state, cardId).cardType !== "clash"
        )
          continue;
        if (!hasGraft(getDefinition(state, cardId)) || isSuppressed(state, cardId)) {
          if (!effect.selected) bonus(cardId);
          continue;
        }
        for (const hostId of hosts) {
          if (cardId === hostId || !canAddWeaponAttachment(state, hostId, cardId)) continue;
          if (!effect.selected) {
            options.push({
              label: `${getDefinition(state, cardId).name} → ${getDefinition(state, hostId).name}`,
              effects: [{ ...effect, selected: { cardId, hostId } }],
            });
            continue;
          }
          if (effect.selected.cardId !== cardId || effect.selected.hostId !== hostId) continue;
          detachAttachedCards(state, cardId);
          card.attachedTo = hostId;
          fireTriggers(
            state,
            { event: "attached", sourceId: cardId, eventCardId: cardId },
            { state, playerId: card.controller, sourceId: cardId },
          );
          bonus(hostId);
          return;
        }
      }
      if (!options.length) return;
      if (effect.optional) options.push({ label: "Decline", effects: [] });
      executeEffects([{ type: "chooseOne", prompt: "Attach a card with Graft", options }], ctx);
      return;
    }
    case "graft": {
      const hostId = resolveEffectTargets(state, effect.target, ctx)[0];
      const graft = state.cards[ctx.sourceId];
      if (
        !graft ||
        graft.zone !== "clash" ||
        graft.faceDown ||
        graft.attachedTo ||
        !hostId ||
        graft.instanceId === hostId ||
        getDefinition(state, graft.instanceId).cardType !== "clash" ||
        getDefinition(state, hostId).cardType !== "clash" ||
        !canAddWeaponAttachment(state, hostId, graft.instanceId)
      )
        return;
      // A Weapon cannot continue to host Weapons of its own.
      detachAttachedCards(state, graft.instanceId);
      graft.attachedTo = hostId;
      if (effect.temper)
        executeEffects(
          [{ type: "addCounters", target: { type: "source" }, counter: "temper", amount: 1 }],
          ctx,
        );

      logMove(state, {
        type: "effect.graft",
        playerId: ctx.playerId,
        public: true,
        message: `${getDefinition(state, graft.instanceId).name} Grafts to ${getDefinition(state, hostId).name}.`,
      });
      // Attach has its own declarations, independent of the Graft activation.
      const attachment = { state, playerId: ctx.playerId, sourceId: graft.instanceId };
      fireTriggers(
        state,
        { event: "attached", sourceId: graft.instanceId, eventCardId: graft.instanceId },
        attachment,
      );
      fireTriggers(
        state,
        {
          event: "grafted",
          sourceId: graft.instanceId,
          eventCardId: hostId,
          effectController: ctx.playerId,
        },
        attachment,
      );
      return;
    }
    case "defeat": {
      const ids = resolveEffectTargets(state, effect.target, ctx);
      const inherit = effect.inherit;
      if (!inherit) {
        queueDefeats(state, ids);
        return;
      }
      const transfers = new Map(
        ids.map((id) => {
          const effects: AcEffect[] = [
            {
              type: "modifyStats",
              target: { type: "self" },
              attack: effectiveAttack(state, id),
              duration: inherit.attack,
            },
          ];
          for (const keyword of effectiveKeywords(state, id))
            effects.push({
              type: "gainKeyword",
              target: { type: "self" },
              keyword,
              duration: inherit.keywords,
              ...(isNumberedKeyword(keyword) ? { value: keywordValue(state, id, keyword) } : {}),
            });
          return [id, effects];
        }),
      );
      for (const id of queueDefeats(state, ids)) executeEffects(transfers.get(id) ?? [], ctx);
      return;
    }
    case "sendToOblivion": {
      ctx.movedCount = 0;
      ctx.movedAttackPower = 0;
      ctx.movedResourceCostTotal = 0;
      const hosts = [
        ...new Set(
          [effect.target, ...(effect.additionalTargets ?? [])].flatMap((target) =>
            resolveEffectTargets(state, target, ctx),
          ),
        ),
      ];
      const sendTargets = effect.attachmentsOnly
        ? Object.values(state.cards)
            .filter((card) => card.attachedTo && hosts.includes(card.attachedTo))
            .map((card) => card.instanceId)
        : hosts;
      const sendLimit =
        effect.amount === undefined ? sendTargets.length : evaluateAmount(effect.amount, ctx);
      const eligible = sendTargets.slice(0, Math.max(0, sendLimit)).filter((targetId) => {
        if (getDefinition(state, targetId).cardType === "contender") return false;
        if (effect.must) return true;
        if (!isMoveGuarded(state, targetId, ctx.resolvedController ?? ctx.playerId)) return true;
        logMove(state, {
          type: "effect.moveGuarded",
          message: `${getDefinition(state, targetId).name} is protected from this effect.`,
          public: true,
        });
        return false;
      });
      const firstSendTarget = sendTargets
        .slice(0, Math.max(0, sendLimit))
        .find((id) => getDefinition(state, id).cardType !== "contender");
      const targetController = firstSendTarget
        ? state.cards[firstSendTarget].controller
        : undefined;
      // 605.2f: retain the sent object's power before leaving play clears its modifiers.
      const snapshots = new Map(
        eligible.map((id) => [
          id,
          {
            attack: effectiveAttack(state, id),
            cost: initialResourceCost(state, id),
            zone: state.cards[id].zone,
          },
        ]),
      );
      const sent = sendCardsToOblivionSimultaneously(state, eligible, ctx.playerId, effect.must);
      ctx.movedCount = sent.length;
      ctx.movedAttackPower = sent[0] ? snapshots.get(sent[0])!.attack : 0;
      ctx.movedResourceCostTotal = sent.reduce((total, id) => total + snapshots.get(id)!.cost, 0);
      for (const cardId of eligible) {
        // An unchanged object (including a card already in Oblivion) was
        // neither sent nor banished. Only report an actual replacement.
        if (
          !sent.includes(cardId) &&
          !(snapshots.get(cardId)!.zone !== "banished" && state.cards[cardId]?.zone === "banished")
        )
          continue;
        logMove(state, {
          type: "effect.sendToOblivion",
          message: sent.includes(cardId)
            ? `${getDefinition(state, cardId).name} is sent to Oblivion.`
            : `${getDefinition(state, cardId).name} is banished instead of sent to Oblivion.`,
          public: true,
        });
      }
      return {
        ...(effect.bind && sent[0] ? { [effect.bind]: sent[0] } : {}),
        ...(effect.bindController && targetController
          ? { [effect.bindController]: targetController }
          : {}),
      };
    }
    case "banishUntilLeavesPlay": {
      const targets = resolveEffectTargets(state, effect.target, ctx);
      const untilId = resolveEffectTargets(state, effect.until, ctx)[0];
      const until = untilId ? state.cards[untilId] : undefined;
      // 605.2h: this single effect requires both targets to remain legal.
      if (!until || !isInPlayZone(until)) return;
      const untilObjectVersion = until.objectVersion ?? 0;
      for (const cardId of targets) {
        const card = state.cards[cardId];
        if (
          !card ||
          !(
            card.zone === "clash" ||
            card.zone === "accessory" ||
            card.zone === "clashground" ||
            card.zone === "resource"
          )
        )
          continue;
        const previousZone = card.zone;
        if (isMoveGuarded(state, cardId, ctx.resolvedController ?? ctx.playerId, "banished"))
          continue;
        moveCardToZone(state, cardId, "banished", ctx.playerId);
        if (state.cards[cardId].zone !== "banished") continue;
        logMove(state, {
          type: "effect.banish",
          public: true,
          message: `${getDefinition(state, cardId).name} is banished until ${getDefinition(state, untilId).name} leaves play.`,
        });
        if (!card.isToken)
          state.pendingZoneReturns.push({
            cardId,
            objectVersion: card.objectVersion ?? 0,
            previousZone,
            untilId,
            untilObjectVersion,
            effectController: ctx.resolvedController ?? ctx.playerId,
          });
      }
      return;
    }
    case "banish": {
      ctx.movedCount = 0;
      let boundId: string | undefined;
      const banishedTypes = new Set<AcCardType>();
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        const target = state.cards[targetId];
        if (!target) continue;
        const definition = getDefinition(state, targetId);
        if (definition.cardType === "contender") continue;
        if (!effect.must && isMoveGuarded(state, targetId, ctx.playerId, "banished")) continue;
        moveCardToZone(state, targetId, "banished", ctx.playerId);
        if (state.cards[targetId].zone !== "banished") continue;
        banishedTypes.add(definition.cardType);
        ctx.movedCount += 1;
        boundId ??= targetId;
        logMove(state, {
          type: "effect.banish",
          message: `${definition.name} is banished.`,
          public: true,
        });
      }
      if (effect.thenIfDifferentTypes && banishedTypes.size >= 2)
        executeEffects(effect.thenIfDifferentTypes, ctx);
      return effect.bind && boundId ? { [effect.bind]: boundId } : undefined;
    }
    case "discardHand": {
      // No selection is needed when the entire hand is instructed to discard.
      const players = (
        effect.target
          ? effectTargetPlayers(state, effect.target, ctx)
          : playerIdsFor(ctx, effect.controller)
      ).sort((a, b) => (a === state.activePlayer ? -1 : b === state.activePlayer ? 1 : 0));
      const cards = players.flatMap((playerId) =>
        discardCandidates(state, playerId, effect.cardTypes),
      );
      ctx.discardedCount = cards.length;
      discardCards(state, cards, ctx.sourceId);
      return;
    }
    case "discard": {
      ctx.discardedCount = 0;
      const amount = Math.max(0, Math.floor(evaluateAmount(effect.amount, ctx)));
      const capturedController = effect.controllerBinding
        ? ctx.bindings?.[effect.controllerBinding]
        : undefined;
      const resolvedPlayers: PlayerId[] = effect.controllerBinding
        ? capturedController === "player-one" || capturedController === "player-two"
          ? [capturedController]
          : []
        : effect.target
          ? effectTargetPlayers(state, effect.target, ctx)
          : playerIdsFor(ctx, effect.controller);
      const players = resolvedPlayers.sort((a, b) =>
        a === state.activePlayer ? -1 : b === state.activePlayer ? 1 : 0,
      );
      if (!effect.random) {
        const { state: _state, ...context } = ctx;
        return continueDiscard(
          state,
          {
            remaining: players.map((playerId) => ({ playerId, amount })),
            cardTypes: effect.cardTypes,
            subtypes: effect.subtypes,
            bind: effect.bind,
            count: 0,
            context,
          },
          ctx,
        );
      }
      let first: string | undefined;
      for (const playerId of players) {
        const hand = discardCandidates(state, playerId, effect.cardTypes, effect.subtypes);
        const batch: string[] = [];
        for (let i = 0; i < amount && hand.length; i += 1) {
          const [id] = hand.splice(Math.floor(random(state) * hand.length), 1);
          discardOne(state, id, ctx.sourceId);
          batch.push(id);
          ctx.discardedCount += 1;
          first ??= id;
        }
        fireDiscardBatch(state, playerId, batch);
      }
      return effect.bind && first ? { [effect.bind]: first } : undefined;
    }
    case "discardTarget": {
      const targetId = ctx.targetId;
      const target = targetId === undefined ? undefined : state.cards[targetId];
      if (!target || target.zone !== "hand") return;
      discardCards(state, [target.instanceId], ctx.sourceId);
      ctx.discardedCount = (ctx.discardedCount ?? 0) + 1;
      return;
    }

    case "restore": {
      // 704.26c: restore the current top cards, not arbitrary chosen cards.
      const ids = state.oblivionOrder[ctx.playerId].slice(0, effect.amount);
      for (const id of ids) {
        moveCardToZone(state, id, "deck");
        state.deckOrder[ctx.playerId].push(id);
      }
      logMove(state, {
        playerId: ctx.playerId,
        type: "effect.restore",
        message: `Restore puts ${ids.length} card(s) on the bottom of the deck.`,
        public: true,
      });
      return;
    }
    case "returnToDeckBottom": {
      ctx.movedCount = 0;
      const targets = [
        ...new Set(
          [effect.target, ...(effect.additionalTargets ?? [])].flatMap((target) =>
            resolveEffectTargets(state, target, ctx),
          ),
        ),
      ];
      // Determine both legal moves before this instruction changes either object.
      const eligible = targets.filter(
        (id) =>
          getDefinition(state, id).cardType !== "contender" &&
          !isMoveGuarded(state, id, ctx.resolvedController ?? ctx.playerId, "deck"),
      );
      const moved: string[] = [];
      for (const targetId of eligible) {
        const target = state.cards[targetId];
        if (!target) continue;
        const targetDefinition = getDefinition(state, targetId);
        const fromClash = target.zone === "clash" && targetDefinition.cardType === "clash";
        const controller = target.controller;
        moveCardToZone(state, targetId, "deck");
        if (target.zone !== "deck" || target.tokenLeftPlay) continue;
        state.deckOrder[target.owner] = state.deckOrder[target.owner].filter(
          (id) => id !== targetId,
        );
        state.deckOrder[target.owner].push(targetId);
        if (fromClash)
          fireTriggers(
            state,
            { event: "clashPutOnBottomFromPlay", eventCardId: targetId, eventPlayerId: controller },
            ctx,
          );
        ctx.movedCount += 1;
        moved.push(targetId);
        logMove(state, {
          type: "effect.deckBottom",
          message: `${targetDefinition.name} is put on the bottom of its owner's deck.`,
          public: true,
        });
      }
      // 401.4: a common owner chooses the relative order of simultaneous arrivals.
      for (const owner of [state.activePlayer, opponentOf(state.activePlayer)]) {
        const cards = moved.filter((id) => state.cards[id].owner === owner);
        if (cards.length > 1)
          executeEffects(
            [
              {
                type: "orderDeckCards",
                bottomOnly: true,
                remaining: cards,
                top: [],
                bottom: [],
                then: [],
              },
            ],
            { ...ctx, playerId: owner },
          );
      }
      return;
    }
    case "returnToDeckTop": {
      // "Put target ... on top of its owner's deck": remove from play and
      // place on top of the owner's deck order (rule 410).
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        const target = state.cards[targetId];
        if (!target) continue;
        const targetDefinition = getDefinition(state, targetId);
        if (targetDefinition.cardType === "contender") continue;
        // 704.10b: putting an incoming permanent into the deck would prevent entry.
        // Actions in Standby are already in play (306.7), so this does not guard them.
        if (
          target.zone === "standby" &&
          targetDefinition.cardType !== "action" &&
          effectiveKeywords(state, targetId).includes("irrefutable")
        ) {
          logMove(state, {
            type: "effect.deckTop",
            message: `${targetDefinition.name} is Irrefutable and can't be prevented from entering play.`,
            public: true,
          });
          continue;
        }
        if (isMoveGuarded(state, targetId, ctx.playerId, "deck")) continue;
        moveCardToZone(state, targetId, "deck");
        if (target.zone !== "deck" || target.tokenLeftPlay) continue;
        state.deckOrder[target.owner] = state.deckOrder[target.owner].filter(
          (id) => id !== targetId,
        );
        state.deckOrder[target.owner].unshift(targetId);
        logMove(state, {
          type: "effect.deckTop",
          message: `${targetDefinition.name} is put on top of its owner's deck.`,
          public: true,
        });
      }
      return;
    }
    case "preventNextGlobalDamage": {
      const dealer = effect.target ? resolveEffectTargets(state, effect.target, ctx)[0] : undefined;
      if ((effect.target && !dealer) || (effect.duration === "endOfClash" && !state.clash)) return;
      const amount = Math.max(0, evaluateAmount(effect.amount, ctx));
      if (amount > 0)
        state.sharedDamageBarriers.push({
          id: `shared-barrier-${state.turnNumber}-${state.sharedDamageBarriers.length}`,
          ...(effect.source ? { source: effect.source } : {}),
          ...(dealer
            ? { dealer: { cardId: dealer, version: state.cards[dealer].objectVersion ?? 0 } }
            : {}),
          ...(effect.putOnBottomIfNoDamage ? { putOnBottomIfNoDamage: true as const } : {}),
          controller: ctx.resolvedController ?? ctx.playerId,
          sourceId: ctx.sourceId,
          damageType: effect.damageType,
          expires: effect.duration,
          remaining: amount,
        });
      return;
    }
    case "preventNextDamage": {
      // Rule 504.8: the current Clash duration has already ended.
      if (effect.duration === "endOfClash" && !state.clash) return;
      for (const cardId of resolveEffectTargets(state, effect.target, ctx)) {
        state.cards[cardId]?.temporaryMods.push({
          ...preventionOrigin(ctx),
          damageBarrier: {
            damageType: effect.damageType,
            remaining: Math.max(0, evaluateAmount(effect.amount, ctx)),
          },
          expires: effect.duration,
          ...(effect.duration === "endOfNextClashThisTurn" || effect.duration === "endOfNextClash"
            ? { skipCurrentClash: state.clash !== null }
            : {}),
        });
      }
      return;
    }
    case "redirectNextNonClashDamage": {
      const source = state.cards[ctx.sourceId];
      if (source?.zone !== "clash") return;
      for (const id of resolveEffectTargets(state, effect.target, ctx)) {
        if (id === ctx.sourceId) continue;
        state.cards[id].temporaryMods.push({
          expires: "permanent",
          redirectNextNonClashDamage: {
            sourceId: ctx.sourceId,
            version: source.objectVersion ?? 0,
            playerId: ctx.playerId,
          },
        });
      }
      return;
    }
    case "prohibitObstruction": {
      const attackerId = state.clash?.attackerId;
      if (
        attackerId &&
        (attackerId === ctx.sourceId || state.cards[ctx.sourceId]?.attachedTo === attackerId)
      )
        state.cards[attackerId].temporaryMods.push({
          prohibitObstruction: true,
          clashDefenseAtLeast: effect.clashDefenseAtLeast,
          expires: "endOfClash",
        });
      return;
    }
    case "requireEqualKeywordsToObstruct": {
      if (state.clash?.attackerId === ctx.sourceId)
        state.cards[ctx.sourceId]?.temporaryMods.push({
          requireEqualKeywordsToObstruct: true,
          expires: "endOfClash",
        });
      return;
    }
    case "preventClashDamage": {
      if (!state.clash) return;
      if (!effect.target) state.clash.preventAllDamage = true;
      else
        for (const cardId of resolveEffectTargets(state, effect.target, ctx)) {
          state.cards[cardId]?.temporaryMods.push({
            preventDealtClashDamage: true,
            preventAllDealtDamage: effect.allFromSource,
            expires: effect.duration ?? "endOfClash",
          });
        }
      return;
    }
    case "preventSendingToOblivion": {
      if (effect.duration === "endOfClash" && !state.clash) return;
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        state.cards[targetId]?.temporaryMods.push({
          preventSendingToOblivion: true,
          expires: effect.duration,
          ...(effect.duration === "endOfNextClashThisTurn" || effect.duration === "endOfNextClash"
            ? { skipCurrentClash: state.clash !== null }
            : {}),
        });
        logMove(state, {
          type: "effect.preventSendingToOblivion",
          message: `${getDefinition(state, targetId).name} can't be sent to Oblivion while this effect lasts.`,
          public: true,
        });
      }
      return;
    }
    case "grantProtection": {
      if (effect.duration === "endOfClash" && !state.clash) return;
      // "This card can't be dealt clash damage this Clash": a temporary
      // protection the damage pipeline honors until it expires.
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        state.cards[targetId]?.temporaryMods.push({
          ...preventionOrigin(ctx),
          prevent: effect.damageType,
          ...(effect.preventedDamageStatBonus
            ? {
                preventedDamageStatBonus: {
                  ...effect.preventedDamageStatBonus,
                  sourceId: ctx.sourceId,
                },
              }
            : {}),
          expires: effect.duration,
          ...(effect.duration === "endOfNextClashThisTurn" || effect.duration === "endOfNextClash"
            ? { skipCurrentClash: state.clash !== null }
            : {}),
        });
      }
      return;
    }
    case "returnToHand": {
      const maximum =
        effect.max === undefined ? undefined : Math.max(0, evaluateAmount(effect.max, ctx));
      ctx.movedCount = 0;
      let returnedClash: string | undefined;
      for (const targetId of resolveEffectTargets(state, effect.target, ctx).slice(0, maximum)) {
        const target = state.cards[targetId];
        if (!target) continue;
        const targetDefinition = getDefinition(state, targetId);
        if (targetDefinition.cardType === "contender") continue;
        if (target.zone === "hand") continue;
        if (effect.preventSameNameThisTurn) {
          const restrictions = (state.forbiddenPlayNames ??= {});
          (restrictions[target.controller] ??= []).push(
            constructedName(targetDefinition.name).toLowerCase(),
          );
        }
        if (isMoveGuarded(state, targetId, ctx.playerId, "hand")) continue;
        const fromPlay =
          target.zone === "clash" && targetDefinition.cardType === "clash" && isInPlayZone(target);
        moveCardToZone(state, targetId, "hand");
        if (state.cards[targetId]?.zone !== "hand") continue;
        if (fromPlay) returnedClash ??= targetId;
        ctx.movedCount += 1;
        logMove(state, {
          type: "effect.returnToHand",
          message: `${targetDefinition.name} is returned to its owner's hand.`,
          public: true,
        });
      }
      if (returnedClash) recordClashReturn(ctx, returnedClash);
      return;
    }
    case "removeExhaust": {
      for (const id of resolveEffectTargets(state, effect.target, ctx)) {
        const target = state.cards[id];
        if (!target?.exhausted) continue;
        // 703.18: the card stays engaged. Only the Exhaust restriction ends.
        target.exhausted = false;
        logMove(state, {
          type: "effect.removeExhaust",
          message: `${getDefinition(state, id).name} loses Exhaust.`,
          public: true,
        });
      }
      return;
    }
    case "exhaust": {
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        exhaustCard(state, targetId, ctx.resolvedController ?? ctx.playerId, ctx.sourceId);
      }
      return;
    }
    case "preventAttacking": {
      // Rule 504.8: the current Clash duration has already ended.
      if (effect.duration === "endOfClash" && !state.clash) return;
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        const target = state.cards[targetId];
        if (!target) continue;
        target.temporaryMods.push({
          preventAttacking: true,
          againstContendersOnly: effect.againstContendersOnly,
          ...(effect.againstController !== undefined
            ? { attackProhibitedAgainst: playerIdsFor(ctx, effect.againstController) }
            : {}),
          expires: effect.duration,
          ...(effect.duration === "endOfNextClashThisTurn" || effect.duration === "endOfNextClash"
            ? { skipCurrentClash: state.clash !== null }
            : {}),
          ...(effect.duration === "startOfGrantedNextTurn" ||
          effect.duration === "endOfGrantedNextTurn"
            ? { grantedBy: ctx.playerId }
            : {}),
        });
        logMove(state, {
          type: "effect.preventAttacking",
          message: `${getDefinition(state, targetId).name} cannot attack.`,
          public: true,
        });
      }
      return;
    }
    case "preventObstructing": {
      if (effect.duration === "endOfClash" && !state.clash) return;
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        state.cards[targetId]?.temporaryMods.push({
          preventObstructing: true,
          expires: effect.duration,
          ...(effect.duration === "startOfGrantedNextTurn" ||
          effect.duration === "endOfGrantedNextTurn"
            ? { grantedBy: ctx.playerId }
            : {}),
          ...(effect.duration === "endOfNextClashThisTurn" || effect.duration === "endOfNextClash"
            ? { skipCurrentClash: state.clash !== null }
            : {}),
        });
        logMove(state, {
          type: "effect.preventObstructing",
          message: `${getDefinition(state, targetId).name} cannot obstruct.`,
          public: true,
        });
      }
      return;
    }
    case "preventClashStatIncreases": {
      for (const playerId of playerIdsFor(ctx, effect.controller)) {
        state.preventClashStatIncreases[playerId] = true;
      }
      return;
    }
    case "flipContender": {
      for (const playerId of playerIdsFor(ctx, effect.controller)) {
        const contender = getContender(state, playerId);
        const current = getDefinition(state, contender.instanceId);
        if (current.cardType !== "contender" || !current.otherFaceId) continue;
        const face = state.definitions[current.otherFaceId];
        if (!face || face.cardType !== "contender" || face.otherFaceId !== current.id) continue;
        // 711.1: change characteristics, retaining health, status, counters,
        // damage and granted effects on this same permanent.
        contender.definitionId = face.id;
        for (const weapon of Object.values(state.cards)) {
          if (weapon.attachedTo !== contender.instanceId) continue;
          const definition = getDefinition(state, weapon.instanceId);
          if (
            definition.cardType === "accessory" &&
            "attachRestriction" in definition &&
            definition.attachRestriction &&
            !resolveEffectTargets(state, definition.attachRestriction.host, {
              state,
              playerId: weapon.controller,
              sourceId: weapon.instanceId,
            }).includes(contender.instanceId)
          ) {
            detachCard(state, weapon);
          }
        }
        logMove(state, {
          playerId,
          type: "contender.flip",
          public: true,
          message: `${current.name} flips to ${face.name}.`,
        });
        fireTriggers(
          state,
          {
            event: "contenderFlipped",
            sourceId: contender.instanceId,
            eventCardId: contender.instanceId,
          },
          { state, playerId, sourceId: contender.instanceId },
        );
      }
      return;
    }
    case "copyClashUntilEndOfTurn": {
      const [copy] = resolveEffectTargets(state, effect.target, ctx);
      const [original] = resolveEffectTargets(state, effect.original, ctx);
      if (
        !copy ||
        !original ||
        getDefinition(state, copy).cardType !== "clash" ||
        getDefinition(state, original).cardType !== "clash"
      )
        return;
      // 708.2. Only the printed characteristics change, once, on resolution.
      const card = state.cards[copy];
      card.definitionBeforeCopy ??= card.definitionId;
      card.definitionId = state.cards[original].definitionId;
      logMove(state, {
        type: "effect.copy",
        public: true,
        playerId: ctx.playerId,
        message: `The selected Clash card copies ${getDefinition(state, original).name} until end of turn.`,
      });
      return;
    }
    case "takeControl": {
      if (
        effect.duration === "untilSourceLeaves" &&
        !resolveEffectTargets(
          state,
          { type: "source", zones: ["contender", "clash", "clashground", "accessory", "resource"] },
          ctx,
        ).length
      )
        return;
      const recipient = effect.recipient === "opponent" ? opponentOf(ctx.playerId) : ctx.playerId;
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        const target = state.cards[targetId];
        if (
          !target ||
          (!isInPlayZone(target) && !(target.zone === "accessory" && target.faceDown)) ||
          getDefinition(state, targetId).cardType === "contender"
        )
          continue;
        if (isAttachedEmpowerment(state, target)) continue;
        if (exclusiveNameConflict(state, getDefinition(state, targetId), recipient, targetId))
          continue;
        // Preserve ownership, attachments, damage, counters, and entry history.
        if (target.controller !== recipient && state.clash?.attackerId === targetId)
          state.clash.attackerRemoved = true;
        if (effect.duration === "endOfTurn") {
          target.controllerBeforeEndOfTurn ??= target.controller;
        } else if (effect.duration === "untilSourceLeaves") {
          (target.controlUntilLeave ??= []).push({
            sourceId: ctx.sourceId,
            prior: target.controller,
            priorBeforeEndOfTurn: target.controllerBeforeEndOfTurn,
          });
          target.controllerBeforeEndOfTurn = undefined;
        } else {
          delete target.controlUntilLeave;
          // A later permanent control effect supersedes earlier temporary ones.
          target.controllerBeforeEndOfTurn = undefined;
        }
        const changed = target.controller !== recipient;
        target.controller = recipient;
        if (effect.ready) readyByEffect(ctx, target);
        if (changed) recordControlGift(ctx, target);

        logMove(state, {
          type: "effect.takeControl",
          message: `${getDefinition(state, targetId).name} changes control.`,
          public: true,
        });
      }
      return;
    }
    case "replaceDefenders": {
      const clash = state.clash;
      if (!clash || clash.damageResolution || clash.attackNegated) return;
      const targetId = resolveEffectTargets(state, effect.target, ctx)[0];
      const target = targetId ? state.cards[targetId] : undefined;
      const attacker = state.cards[clash.attackerId];
      // Appendix B, AC5-037: an offensive card cannot become this Clash's defender.
      if (
        !target ||
        !attacker ||
        target.controller === attacker.controller ||
        targetId === clash.attackerId ||
        target.zone !== "clash" ||
        target.faceDown ||
        getDefinition(state, targetId).cardType !== "clash" ||
        isAttackProhibitedByEffect(state, clash.attackerId, targetId)
      )
        return;
      clash.targetId = targetId;
      clash.obstructors.splice(0);
      logMove(state, {
        type: "clash.replaceDefenders",
        message: `${getDefinition(state, targetId).name} becomes the new defender of this Clash.`,
        public: true,
      });
      return;
    }
    case "readyAtEndOfTurn": {
      for (const cardId of resolveEffectTargets(state, effect.target, ctx)) {
        const card = state.cards[cardId];
        if (card?.zone === "clash")
          (state.endOfTurnReadies ??= []).push({
            sourceId: ctx.sourceId,
            controller: ctx.playerId,
            cardId,
            objectVersion: card.objectVersion ?? 0,
          });
      }
      return;
    }
    case "readyAfterClash": {
      if (!state.clash) return;
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        const card = state.cards[targetId];
        if (!card || card.zone !== "clash" || getDefinition(state, targetId).cardType !== "clash")
          continue;
        card.readyAfterClash = [
          ...(card.readyAfterClash ?? []),
          { sourceId: ctx.sourceId, playerId: ctx.playerId },
        ];
        logMove(state, {
          type: "effect.readyAfterClash",
          message: `${getDefinition(state, targetId).name} will ready after this clash.`,
          public: true,
        });
      }
      return;
    }
    case "ready": {
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        const target = state.cards[targetId];
        if (target && !target.ready) {
          readyByEffect(ctx, target);
          logMove(state, {
            type: "effect.ready",
            message: `${getDefinition(state, targetId).name} readies.`,
            public: true,
          });
        }
      }
      return;
    }
    case "engage": {
      let engaged = false;
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        const target = state.cards[targetId];
        if (
          target &&
          target.ready &&
          getDefinition(state, targetId).cardType === "contender" &&
          activeStaticAbilities(state).some(
            (view) => view.ability.kind === "static" && view.ability.contenderLockout !== undefined,
          )
        ) {
          continue;
        }
        if (target && target.ready) {
          target.ready = false;
          engaged = true;
          fireTriggers(
            state,
            {
              event: "becomesEngaged",
              sourceId: targetId,
              eventCardId: targetId,
              effectSourceId: ctx.sourceId,
              effectController: ctx.resolvedController ?? ctx.playerId,
            },
            { state, playerId: target.controller, sourceId: targetId },
          );
        }
      }
      if (engaged) executeEffects(effect.thenIfEngaged ?? [], ctx);
      return;
    }
    case "limitFurtherAttacks": {
      const players = effect.target
        ? effectTargetPlayers(state, effect.target, ctx)
        : playerIdsFor(ctx, effect.controller);
      for (const playerId of players) {
        const ceiling =
          (state.attacksDeclaredByPlayer[playerId] ?? 0) + Math.max(0, Math.floor(effect.amount));
        const limit = Math.min(state.attackDeclarationLimitByPlayer[playerId] ?? Infinity, ceiling);
        state.attackDeclarationLimitByPlayer[playerId] = limit;
        logMove(state, {
          playerId,
          type: "effect.limitFurtherAttacks",
          message: `${state.players[playerId].name} may declare at most ${Math.max(0, limit - (state.attacksDeclaredByPlayer[playerId] ?? 0))} more attacks this turn.`,
          public: true,
        });
      }
      return;
    }
    case "allowAmbushFromHand":
      (state.ambushFromHand ??= {})[ctx.playerId] = true;
      return;
    case "activatePortal": {
      if (isPortalSuppressed(state, ctx.playerId)) {
        logMove(state, {
          type: "effect.prevent",
          message: "A card effect prevents the Portal from activating.",
          public: true,
        });
        return;
      }
      state.portalOpen = !state.portalOpen;
      logMove(state, {
        type: "effect.portal",
        message: `The Portal is now ${state.portalOpen ? "open" : "closed"}.`,
        public: true,
      });
      fireTriggers(state, { event: "portalActivated" }, ctx);
      if (effect.then) executeEffects(effect.then, ctx);
      return;
    }
    case "moveCounters": {
      const [sourceId] = resolveEffectTargets(state, effect.source, ctx);
      const [targetId] = resolveEffectTargets(state, effect.target, ctx);
      const source = sourceId ? state.cards[sourceId] : undefined;
      const target = targetId ? state.cards[targetId] : undefined;
      if (!source || !target || source === target || !isInPlayZone(source) || !isInPlayZone(target))
        return;
      const amount = Math.min(
        source.counters[effect.counter] ?? 0,
        Math.max(0, Math.floor(evaluateAmount(effect.amount, ctx))),
      );
      if (!amount) return;
      source.counters[effect.counter] -= amount;
      target.counters[effect.counter] = (target.counters[effect.counter] ?? 0) + amount;
      observeCountersPlaced(ctx, target, effect.counter, amount);
      logMove(state, {
        type: "effect.moveCounters",
        public: true,
        counterMove: {
          kind: effect.counter,
          amount,
          fromId: source.instanceId,
          toId: target.instanceId,
        },
        message: `${amount} ${effect.counter} counter(s) moved from ${getDefinition(state, source.instanceId).name} to ${getDefinition(state, target.instanceId).name}.`,
      });
      return;
    }
    case "accumulate": {
      if (effect.objectId === undefined) {
        const options = Object.values(state.cards)
          .filter(isInPlayZone)
          .map((card) => ({
            label:
              getDefinition(state, card.instanceId).name +
              (card.controller === ctx.playerId ? " (you)" : " (opponent)"),
            effects: [{ type: "accumulate", objectId: card.instanceId } satisfies AcEffect],
          }));
        if (options.length)
          executeEffects(
            [{ type: "chooseOne", prompt: "Accumulate on a card in play", options }],
            ctx,
          );
        return;
      }
      const object = state.cards[effect.objectId];
      if (!object || !isInPlayZone(object)) return;
      // Snapshot the set of counters first. Each kind receives one regardless
      // of the current number (704.40b). Reuse 704.32c's cap for Temper.
      const additions = Object.entries(object.counters)
        .filter(([, n]) => n > 0)
        .map(
          ([counter]) =>
            ({
              type: "addCounters",
              target: { type: "selected" },
              amount: 1,
              counter,
            }) satisfies AcEffect,
        );
      executeEffects(additions, { ...ctx, selectedCardIds: [object.instanceId] });
      return;
    }
    case "removeCountersAmong": {
      const selected = effect.selected ?? [];
      const choices = resolveEffectTargets(state, effect.target, ctx).flatMap((id) =>
        Object.entries(state.cards[id].counters).flatMap(([counter, n]) => {
          if (effect.counter && effect.counter !== counter) return [];
          const left =
            n - selected.filter((item) => item.id === id && item.counter === counter).length;
          return left > 0 ? [{ id, counter, left }] : [];
        }),
      );
      if (effect.declaredX) {
        const needed = Math.min(
          ctx.xValue ?? 0,
          choices.reduce((sum, c) => sum + c.left, 0),
        );
        if (needed > 0)
          executeEffects([{ ...effect, declaredX: undefined, min: needed, max: needed }], ctx);
        return;
      }
      if (selected.length >= effect.max || !choices.length) {
        if (selected.length < effect.min) return;
        for (const { id, counter } of selected) {
          state.cards[id].counters[counter]--;
          logMove(state, {
            type: "effect.counters",
            playerId: ctx.playerId,
            public: true,
            message: `One ${counter} Counter removed from ${getDefinition(state, id).name}.`,
          });
        }
        ctx.countersRemovedCount = selected.length;
        if (selected.length) executeEffects(effect.then ?? [], ctx);
        return;
      }
      const options: { label: string; cardId?: string; effects: AcEffect[] }[] = choices.map(
        ({ id, counter, left }) => ({
          label: `Remove ${counter} from ${getDefinition(state, id).name} (${left})`,
          cardId: id,
          effects: [{ ...effect, selected: [...selected, { id, counter }] }],
        }),
      );
      if (selected.length >= effect.min)
        options.push({
          label: "Finish removing counters",
          effects: [{ ...effect, max: selected.length }],
        });
      executeEffects(
        [
          {
            type: "chooseOne",
            prompt: `Choose counters (${selected.length}/${effect.max})`,
            options,
          },
        ],
        ctx,
      );
      return;
    }
    case "removeCounters": {
      const targetId = resolveEffectTargets(state, effect.target, ctx)[0];
      if (!targetId) return;
      const target = state.cards[targetId];
      const amount = Math.max(0, Math.floor(effect.amount));
      const selected = effect.selected ?? {};
      const selectedTotal = Object.values(selected).reduce((total, count) => total + count, 0);
      const remaining = amount - selectedTotal;
      const available = Object.entries(target.counters)
        .filter(([counter]) => effect.counter === undefined || effect.counter === counter)
        .map(([counter, count]) => [counter, count - (selected[counter] ?? 0)] as const)
        .filter(([, count]) => count > 0);
      if (remaining <= 0 || !available.length) {
        // Rules 605.2b/e: finish all choices before performing this removal.
        // A command boundary between removals could otherwise defeat the card
        // before the printed instruction and its follow-up finish.
        ctx.countersAddedCount = 0;
        ctx.countersRemovedCount = 0;
        for (const [counter, count] of Object.entries(selected)) {
          const removed = Math.min(count, target.counters[counter] ?? 0);
          target.counters[counter] = (target.counters[counter] ?? 0) - removed;
          ctx.countersRemovedCount += removed;
          logMove(state, {
            type: "effect.counters",
            message: `${removed} ${counter} counter(s) removed from ${getDefinition(state, targetId).name}.`,
            public: true,
          });
        }
        if (ctx.countersRemovedCount >= amount) executeEffects(effect.then ?? [], ctx);
        return;
      }
      // Counter names are distinct (119.1). A single name needs no choice;
      // otherwise the effect's controller chooses which kind to remove next.
      if (available.length === 1) {
        const [counter, count] = available[0];
        executeEffects(
          [
            {
              ...effect,
              selected: {
                ...selected,
                [counter]: (selected[counter] ?? 0) + Math.min(remaining, count),
              },
            },
          ],
          ctx,
        );
      } else {
        executeEffects(
          [
            {
              type: "chooseOne",
              prompt: "Choose a counter to remove",
              options: available.map(([counter]) => ({
                label: `Remove one ${counter} Counter`,
                effects: [
                  { ...effect, selected: { ...selected, [counter]: (selected[counter] ?? 0) + 1 } },
                ],
              })),
            },
          ],
          ctx,
        );
      }
      return;
    }
    case "addExistingCounterToEachPermanent": {
      const choices: AcEffect[] = [];
      for (const card of Object.values(state.cards)) {
        if (!isInPlayZone(card)) continue;
        const counters = Object.keys(card.counters).filter((name) => card.counters[name] > 0);
        const add = (counter: string): AcEffect => ({
          type: "resolveSelected",
          cardIds: [card.instanceId],
          effects: [{ type: "addCounters", target: { type: "selected" }, amount: 1, counter }],
        });
        if (counters.length === 1) choices.push(add(counters[0]));
        if (counters.length > 1)
          choices.push({
            type: "chooseOne",
            duringResolution: true,
            prompt: "Choose an existing counter on " + getDefinition(state, card.instanceId).name,
            options: counters.map((counter) => ({ label: counter, effects: [add(counter)] })),
          });
      }
      executeEffects(choices, ctx);
      return;
    }
    case "doubleCounters": {
      ctx.countersAddedCount = 0;
      ctx.countersRemovedCount = 0;
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        const card = state.cards[targetId];
        if (!card) continue;
        for (const [counter, amount] of Object.entries(card.counters)) {
          if (amount <= 0) continue;
          if (counter === "temper" && amount >= temperLimit(state, targetId)) continue;
          card.counters[counter] = amount * 2;
          observeCountersPlaced(ctx, card, counter, amount);
          ctx.countersAddedCount += amount;
          logMove(state, {
            type: "effect.counters",
            message: `${amount} ${counter} counter(s) put on ${getDefinition(state, targetId).name}.`,
            public: true,
          });
        }
      }
      return;
    }
    case "addCounters": {
      const counter = effect.counter.toLowerCase();
      const amount = evaluateAmount(effect.amount, ctx);
      ctx.countersAddedCount = 0;
      ctx.countersRemovedCount = 0;
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        const card = state.cards[targetId];
        if (!card) continue;
        const before = card.counters[counter] ?? 0;
        // 704.32c: a card can have at most one Temper Counter.
        card.counters[counter] = Math.min(
          counter === "temper" ? temperLimit(state, targetId) : Infinity,
          Math.max(0, before + amount),
        );
        const added = Math.max(0, card.counters[counter] - before);
        observeCountersPlaced(ctx, card, counter, added);
        ctx.countersAddedCount += added;
        ctx.countersRemovedCount += Math.max(0, before - card.counters[counter]);
        if (effect.removeAfterClash && state.clash && added > 0) {
          const removals = (card.removeCountersAfterClash ??= {});
          removals[counter] = (removals[counter] ?? 0) + added;
        }
        logMove(state, {
          type: "effect.counters",
          message: `${Math.abs(card.counters[counter] - before)} ${effect.counter} counter(s) ${amount < 0 ? "removed from" : "put on"} ${getDefinition(state, targetId).name}.`,
          public: true,
        });
      }
      return;
    }
    case "returnAnsweredToDeckTop": {
      const index = ctx.answeredStandbyId
        ? state.standby.findIndex((item) => item.id === ctx.answeredStandbyId)
        : -1;
      const item = state.standby[index];
      if (!item?.cardId || state.cards[item.cardId]?.zone !== "standby") return;
      state.standby.splice(index, 1);
      const card = state.cards[item.cardId];
      moveCardToZone(state, card.instanceId, "deck");
      state.deckOrder[card.owner] = state.deckOrder[card.owner].filter(
        (id) => id !== card.instanceId,
      );
      state.deckOrder[card.owner].unshift(card.instanceId);
      logMove(state, {
        type: "effect.deckTop",
        playerId: item.controller,
        public: true,
        message: `${getDefinition(state, card.instanceId).name} is put on top of its owner's deck from Standby.`,
      });
      return;
    }
    case "negate": {
      // Rule 703.4a - cancel the Standby object this card/effect answered.
      const selectedTarget = effect.target
        ? resolveEffectTargets(state, effect.target, ctx)[0]
        : undefined;
      const targetIndex = effect.target
        ? selectedTarget === undefined
          ? -1
          : state.standby.findIndex(
              (item) =>
                item.cardId === selectedTarget &&
                ((effect.toZone !== "sendOblivion" && effect.toZone !== "setAccessory") ||
                  item.trapActivation),
            )
        : ctx.answeredStandbyId
          ? state.standby.findIndex((item) => item.id === ctx.answeredStandbyId)
          : state.standby.length - 1;
      const targetItem = state.standby[targetIndex];
      if (!targetItem) return;
      if (
        (effect.toZone === "setAccessory" || effect.toZone === "sendOblivion") &&
        !targetItem.trapActivation
      )
        return;
      if (
        targetItem.cardId &&
        !targetItem.trapActivation &&
        state.cards[targetItem.cardId]?.zone !== "standby"
      )
        return;
      if (targetItem.cardId) {
        const targetDefinition = getDefinition(state, targetItem.cardId);
        const wouldEnterPlay =
          targetDefinition.cardType === "clash" ||
          targetDefinition.cardType === "clashground" ||
          (targetDefinition.cardType === "accessory" && targetDefinition.subtype !== "trap");
        if (wouldEnterPlay && effectiveKeywords(state, targetItem.cardId).includes("irrefutable")) {
          // Rule 704.10b - Irrefutable cards can't be prevented from entering play.
          logMove(state, {
            type: "effect.negate",
            message: `${targetDefinition.name} is Irrefutable and can't be negated.`,
            public: true,
          });
          return;
        }
      }
      state.standby.splice(targetIndex, 1);
      if (!targetItem.cardId) {
        logMove(state, {
          type: "effect.negate",
          message: "An effect in Standby is negated.",
          public: true,
        });
        return;
      }
      if (
        targetItem.trapActivation &&
        targetItem.sourceObjectVersion !== undefined &&
        targetItem.sourceObjectVersion !== (state.cards[targetItem.cardId]?.objectVersion ?? 0)
      ) {
        logMove(state, {
          type: "effect.negate",
          message: `${getDefinition(state, targetItem.cardId).name}'s activated Trap effect is negated.`,
          public: true,
        });
        return;
      }
      if (effect.toZone === "sendOblivion") {
        logMove(state, {
          type: "effect.negate",
          public: true,
          message: `${getDefinition(state, targetItem.cardId).name}'s activated Trap effects are negated.`,
        });
        executeEffects(
          [{ type: "sendToOblivion", target: { type: "selected", zones: ["accessory", "clash"] } }],
          { ...ctx, selectedCardIds: [targetItem.cardId] },
        );
        return;
      }
      if (effect.toZone === "setAccessory") {
        const card = state.cards[targetItem.cardId];
        if (!targetItem.trapActivation || !card) return;
        moveCardToZone(state, card.instanceId, "accessory");
        card.controller = card.owner;
        card.faceDown = true;
        card.ready = true;
        card.setOnTurn = state.turnNumber;
        fireTriggers(
          state,
          {
            event: "cardSet",
            sourceId: card.instanceId,
            eventCardId: card.instanceId,
            cardType: getDefinition(state, card.instanceId).cardType,
          },
          { state, playerId: card.owner, sourceId: card.instanceId },
        );
        logMove(state, {
          type: "effect.negate",
          public: true,
          message: `${getDefinition(state, card.instanceId).name}'s Trap effects are negated and it is put face down into its owner's Accessory Zone.`,
        });
        return;
      }
      const toZone = effect.toZone === "hand" ? "hand" : "oblivion";
      moveCardToZone(state, targetItem.cardId, toZone);
      logMove(state, {
        type: "effect.negate",
        message:
          toZone === "hand"
            ? `${getDefinition(state, targetItem.cardId).name} is negated and returned to its owner's hand.`
            : `${getDefinition(state, targetItem.cardId).name} is negated and put into its owner's Oblivion.`,
        public: true,
      });
      return;
    }
    case "watchNextNonClashDefeat": {
      (state.nextNonClashDefeat ??= []).push({
        sourceId: ctx.sourceId,
        controller: ctx.resolvedController ?? ctx.playerId,
        effects: effect.effects,
      });
      return;
    }
    case "watchDefeat": {
      for (const cardId of resolveEffectTargets(state, effect.target, ctx)) {
        const card = state.cards[cardId];
        if (!card || card.zone !== "clash" || getDefinition(state, cardId).cardType !== "clash")
          continue;
        state.delayedDefeatTriggers.push({
          cardId,
          objectVersion: card.objectVersion ?? 0,
          sourceId: ctx.sourceId,
          controller: ctx.resolvedController ?? ctx.playerId,
          effects: effect.effects,
          xValue: ctx.xValue,
          turn: state.turnNumber,
          thisClashOnly: effect.thisClashOnly,
        });
      }
      return;
    }
    case "watchDamageToContender":
    case "watchClashDamageToContender": {
      for (const cardId of resolveEffectTargets(state, effect.target, ctx))
        state.delayedClashDamageTriggers.push({
          cardId,
          ...(effect.type === "watchDamageToContender"
            ? { anyDamage: true as const, objectVersion: state.cards[cardId]?.objectVersion ?? 0 }
            : {}),
          sourceId: ctx.sourceId,
          controller: ctx.playerId,
          effects: effect.effects,
          xValue: ctx.xValue,
          turn: state.turnNumber,
        });
      return;
    }
    case "preventClashBuffs": {
      if (effect.duration === "endOfClash" && !state.clash) return;
      const playerId = effect.controller === "friendly" ? ctx.playerId : opponentOf(ctx.playerId);
      state.cards[state.players[playerId].contenderId].temporaryMods.push({
        preventClashBuffs: true,
        expires: effect.duration,
      });
      logMove(state, {
        type: "effect.preventClashBuffs",
        playerId,
        message: `${state.players[playerId].name} cannot play Clash Buffs ${effect.duration === "endOfClash" ? "this Clash" : "until end of turn"}.`,
        public: true,
      });
      return;
    }
    case "sendIncomingInsteadOfEntering": {
      const targetId = effect.target
        ? resolveEffectTargets(state, effect.target, ctx)[0]
        : undefined;
      const incoming = effect.target
        ? state.standby.find((item) => item.cardId === targetId)
        : ctx.answeredStandbyId
          ? state.standby.find((item) => item.id === ctx.answeredStandbyId)
          : state.standby[state.standby.length - 1];
      if (incoming?.cardId) {
        if (effect.unlessDiscard) {
          const amount = Math.max(0, Math.floor(effect.unlessDiscard));
          if (discardCandidates(state, incoming.controller).length >= amount) {
            executeEffects(
              [
                {
                  type: "playerChoice",
                  controller: "any",
                  controllerBinding: "incoming-discard-controller",
                  effects: [
                    {
                      type: "chooseOne",
                      prompt: `Discard ${amount} cards to prevent the send?`,
                      options: [
                        {
                          label: `Discard ${amount} cards`,
                          effects: [
                            {
                              type: "discard",
                              controller: "friendly",
                              controllerBinding: "incoming-discard-controller",
                              amount,
                            },
                          ],
                        },
                        {
                          label: "Do not discard",
                          effects: [
                            { type: "sendIncomingInsteadOfEntering", target: effect.target },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
              {
                ...ctx,
                answeredStandbyId: incoming.id,
                bindings: { ...ctx.bindings, "incoming-discard-controller": incoming.controller },
              },
            );
            return;
          }
        }
        incoming.sendInsteadOfEntering = true;
        logMove(state, {
          type: "effect.replaceEntry",
          message: `${getDefinition(state, incoming.cardId).name} will be sent to Oblivion instead of entering play.`,
          public: true,
        });
      }
      return;
    }
    case "returnIncomingInsteadOfEntering": {
      const incoming = state.standby[state.standby.length - 1];
      if (incoming?.cardId) incoming.returnInsteadOfEntering = true;
      return;
    }
    case "negateEnterEffects": {
      for (const id of resolveEffectTargets(state, effect.target, ctx)) {
        const incoming = state.standby.find((item) => item.cardId === id);
        if (incoming) {
          incoming.negateEnterEffects = true;
          logMove(state, {
            type: "effect.negateEnter",
            message: `${getDefinition(state, id).name}'s next Enter effects from this play will be negated.`,
            public: true,
          });
        }
      }
      return;
    }
    case "preventAttachment": {
      for (const id of resolveEffectTargets(state, effect.target, ctx)) {
        const hostId = state.cards[id].attachedTo;
        const host = hostId ? state.cards[hostId] : undefined;
        state.cards[id].temporaryMods.push({
          ...(effect.exceptCurrentHost && host
            ? { attachmentHostLock: { id: host.instanceId, version: host.objectVersion ?? 0 } }
            : { prohibitedAttachmentHostTypes: effect.hostTypes }),
          expires: effect.duration,
        });
      }
      return;
    }
    case "onIncomingEnter":
    case "onIncomingClashEnter": {
      const incoming = ctx.answeredStandbyId
        ? state.standby.find((item) => item.id === ctx.answeredStandbyId)
        : state.standby[state.standby.length - 1];
      if (
        !incoming?.cardId ||
        (effect.type === "onIncomingClashEnter" &&
          getDefinition(state, incoming.cardId).cardType !== "clash")
      )
        return;
      const { state: _state, ...context } = {
        ...ctx,
        targetId: incoming.cardId,
        eventCardId: incoming.cardId,
      };
      incoming.afterEnter = [...(incoming.afterEnter ?? []), { effects: effect.effects, context }];
      return;
    }
    case "engageIncomingClash": {
      const targetId = effect.target
        ? resolveEffectTargets(state, effect.target, ctx)[0]
        : undefined;
      const incoming = effect.target
        ? state.standby.find((item) => item.cardId === targetId)
        : ctx.answeredStandbyId
          ? state.standby.find((item) => item.id === ctx.answeredStandbyId)
          : state.standby[state.standby.length - 1];
      if (incoming?.cardId && getDefinition(state, incoming.cardId).cardType === "clash") {
        incoming.enterEngaged = true;
      }
      return;
    }
    case "negateAttack": {
      if (state.clash) {
        // Rule 703.4b - the clash ends after Standby resolves; no further steps.
        state.clash.attackNegated = true;
        logMove(state, {
          type: "effect.negateAttack",
          message: "The attack is negated.",
          public: true,
        });
      }
      return;
    }
    case "redirectEffectToSource": {
      const replacement = state.cards[ctx.sourceId];
      if (
        replacement?.zone !== "clash" ||
        (ctx.sourceObjectVersion !== undefined &&
          ctx.sourceObjectVersion !== (replacement.objectVersion ?? 0))
      )
        return;
      const targets = resolveEffectTargets(state, effect.from, ctx);
      const selection = effect.selection;
      if (selection) {
        if (!targets.includes(selection.targetId)) return;
        targetChange(state, selection.effectId, selection.targetId, selection.version)?.change(
          ctx.sourceId,
        );
        return;
      }
      const effects = [
        ...state.standby.map((s) => ({
          id: s.id,
          source: s.cardId ?? s.sourceId,
          ids: s.declaredTargetIds ?? [],
        })),
        ...state.pendingTriggers.map((s) => ({
          id: s.id,
          source: s.sourceId,
          ids: s.context.declaredTargetIds ?? [],
        })),
      ];
      const options = effects.flatMap(({ id, source, ids }) =>
        [...new Set(ids)].flatMap((targetId) => {
          if (targetId === ctx.sourceId || !targets.includes(targetId)) return [];
          const version = state.cards[targetId].objectVersion ?? 0;
          const proposal = targetChange(state, id, targetId, version);
          if (!proposal?.candidates.includes(ctx.sourceId)) return [];
          const card = source && state.cards[source] ? getDefinition(state, source).name : id;
          return [
            {
              label: `${card} targeting ${getDefinition(state, targetId).name}`,
              effects: [{ ...effect, selection: { effectId: id, targetId, version } }],
            },
          ];
        }),
      );
      if (options.length === 1) executeEffects(options[0].effects, ctx);
      if (options.length > 1)
        executeEffects(
          [{ type: "chooseOne", prompt: "Change which effect's target?", options }],
          ctx,
        );
      return;
    }
    case "changeTarget": {
      const source = state.cards[ctx.sourceId];
      const id = ctx.answeredStandbyId;
      const old = effect.reattachSource ? source?.attachedTo : ctx.eventCardId;
      if (!id || !old) return;
      const version = effect.reattachSource
        ? ctx.answeredTargets?.[old]
        : ctx.eventCardObjectVersion;
      if (version === undefined) return;
      const proposal = targetChange(state, id, old, version);
      if (!proposal) return;
      const options = effect.reattachSource
        ? Object.keys(state.cards).filter(
            (card) =>
              card !== old &&
              state.cards[card].controller === ctx.playerId &&
              canAttachByEffect(ctx.sourceId, card, ctx),
          )
        : proposal.candidates;
      if (!options.length) return;
      if (!effect.replacement) {
        executeEffects(
          [
            {
              type: "chooseOne",
              prompt: effect.reattachSource ? "Choose a new host or decline" : "Change the target?",
              options: [
                ...options.map((card) => ({
                  label: getDefinition(state, card).name,
                  effects: [{ ...effect, replacement: card }],
                })),
                { label: "Decline", effects: [] },
              ],
            },
          ],
          ctx,
        );
        return;
      }
      if (!options.includes(effect.replacement)) return;
      if (effect.reattachSource) {
        executeEffects(
          [{ type: "attach", weapon: { type: "source" }, host: { type: "selected" } }],
          { ...ctx, selectedCardIds: [effect.replacement] },
        );
        if (source?.attachedTo !== effect.replacement) return;
      }
      proposal.change(effect.replacement);
      return;
    }
    case "mustAttackNextTurn": {
      for (const id of resolveEffectTargets(state, effect.target, ctx)) {
        const card = state.cards[id];
        card.temporaryMods.push({
          mustAttackOnTurn: state.turnNumber + 1,
          expires: "endOfGrantedNextTurn",
          grantedBy: opponentOf(state.activePlayer),
        });
      }
      return;
    }
    case "forceAttack": {
      // Rule 611 - the forced card's attack target locks to this effect's
      // host ("must attack the attached Clash card if able") until the
      // granting controller's next turn starts.
      const source = state.cards[ctx.sourceId];
      const victimId = source?.attachedTo ?? ctx.sourceId;
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        const target = state.cards[targetId];
        if (!target) continue;
        target.temporaryMods.push({
          forcedAttack: { victimId },
          expires: "startOfGrantedNextTurn",
          grantedBy: ctx.playerId,
        });
        logMove(state, {
          type: "effect.forceAttack",
          message: `${getDefinition(state, targetId).name} must attack ${getDefinition(state, victimId).name} if able.`,
          public: true,
        });
      }
      return;
    }
    case "preventContenderAttack": {
      // "Contenders cannot be attacked until end of turn": both Contender
      // cards reject attack declarations until the turn ends.
      for (const player of ["player-one", "player-two"] as const) {
        const contenderId = state.players[player].contenderId;
        const contender = state.cards[contenderId];
        if (!contender) continue;
        contender.temporaryMods.push({
          preventBeingAttacked: true,
          expires: "endOfTurn",
        });
      }
      logMove(state, {
        type: "effect.preventContenderAttack",
        message: "Contenders cannot be attacked until end of turn.",
        public: true,
      });
      return;
    }
    case "suppressAbilities": {
      // "Loses all card effects and abilities until end of turn" (rule 112.8):
      // the same suppression the Alpha Aster mass entry uses.
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        const target = state.cards[targetId];
        if (!target) continue;
        if (!canLoseAbilities(state, targetId)) continue;
        target.temporaryMods.push(abilitySuppressionMod(state, targetId));
        logMove(state, {
          type: "effect.suppressAbilities",
          message: `${getDefinition(state, targetId).name} loses all card effects and abilities until end of turn.`,
          public: true,
        });
      }
      return;
    }
    case "chooseOne": {
      // Rule 113 - "Choose one -": the controller picks exactly one option;
      // only that option's effects resolve.
      const options = effect.options.filter((option) => modeCanMakeRequiredMove(option, ctx));
      if (!options.length) return;
      state.pendingChoices.push({
        id: `choice-${state.nextChoiceNumber++}`,
        kind: "modal",
        playerId: ctx.playerId,
        sourceId: ctx.sourceId,
        resolvedController: ctx.resolvedController,
        declaredTargetIds: ctx.declaredTargetIds,
        selectedCardIds: ctx.selectedCardIds,
        friendlyAnchor: ctx.friendlyAnchor,
        prompt: effect.prompt ?? "Choose one",
        options: options.map((option, index) => ({
          id: String(index),
          label: option.label,
          ...(option.cardId ? { cardId: option.cardId } : {}),
          effects: option.effects,
        })),
        bindings: ctx.bindings,
        initialAttackSnapshots: ctx.initialAttackSnapshots,
        targetId: ctx.targetId,
        eventCardId: ctx.eventCardId,
        eventCardObjectVersion: ctx.eventCardObjectVersion,
        eventSourceId: ctx.eventSourceId,
        eventAmount: ctx.eventAmount,
        answeredPlayInitialCost: ctx.answeredPlayInitialCost,
        drawnAtPlay: ctx.drawnAtPlay,
        playCostTotal: ctx.playCostTotal,
        paidResourceIds: ctx.paidResourceIds,
        paidResourceColors: ctx.paidResourceColors,
        playedFrom: ctx.playedFrom,
        answeredStandbyId: ctx.answeredStandbyId,
        answeredTargets: ctx.answeredTargets,
        sourceObjectVersion: ctx.sourceObjectVersion,
        sourceReferenceObjectVersion: ctx.sourceReferenceObjectVersion,
        sourceHostReference: ctx.sourceHostReference,
        targetObjectVersions: ctx.targetObjectVersions,
        targetObjectVersionsByIndex: ctx.targetObjectVersionsByIndex,
        eventWeaponIds: ctx.eventWeaponIds,
      });
      return;
    }
    case "chooseTarget": {
      // Rule 113.6 - "Target ..." chosen when the ability resolves: the
      // candidates are enumerated now, the controller picks one, and the
      // deferred effects resolve their chosen selectors against it.
      // Candidates are enumerated as a broadcast (a "target X" clause never
      // pre-binds its selector; the pick happens now).
      const enumerate: AcTarget =
        effect.target.type === "card" ||
        effect.target.type === "contender" ||
        effect.target.type === "contenderOrClash"
          ? { ...effect.target, chosen: false }
          : effect.target;
      // The answering player anchors "friendly"/"opponent" candidate
      // scoping (each-player turn-start choices choose their own cards).
      const candidates = resolveEffectTargets(state, enumerate, {
        ...ctx,
        friendlyAnchor: ctx.playerId,
      }).filter(
        (id) =>
          !blockedBySafeguard(state, state.cards[id], ctx.playerId, false, ctx.sourceId) &&
          (!effect.moveRequirement ||
            !isMoveGuarded(
              state,
              id,
              effect.moveRequirement === "resource"
                ? ctx.playerId
                : (ctx.resolvedController ?? ctx.playerId),
              effect.moveRequirement === "sendOblivion" ? undefined : effect.moveRequirement,
            )),
      );
      if (candidates.length === 0) return;
      state.pendingChoices.push({
        id: `choice-${state.nextChoiceNumber++}`,
        kind: "target",
        playerId: ctx.playerId,
        sourceId: ctx.sourceId,
        resolvedController: ctx.resolvedController,
        declaredTargetIds: ctx.declaredTargetIds,
        selectedCardIds: ctx.selectedCardIds,
        prompt: effect.prompt ?? "Choose a target",
        candidates,
        effects: effect.effects,
        bindings: ctx.bindings,
        initialAttackSnapshots: ctx.initialAttackSnapshots,
        targetId: ctx.targetId,
        eventCardId: ctx.eventCardId,
        eventCardObjectVersion: ctx.eventCardObjectVersion,
        eventSourceId: ctx.eventSourceId,
        eventAmount: ctx.eventAmount,
        answeredPlayInitialCost: ctx.answeredPlayInitialCost,
        drawnAtPlay: ctx.drawnAtPlay,
        playCostTotal: ctx.playCostTotal,
        paidResourceIds: ctx.paidResourceIds,
        paidResourceColors: ctx.paidResourceColors,
        playedFrom: ctx.playedFrom,
        answeredStandbyId: ctx.answeredStandbyId,
        answeredTargets: ctx.answeredTargets,
        sourceObjectVersion: ctx.sourceObjectVersion,
        sourceReferenceObjectVersion: ctx.sourceReferenceObjectVersion,
        sourceHostReference: ctx.sourceHostReference,
        targetObjectVersions: ctx.targetObjectVersions,
        targetObjectVersionsByIndex: ctx.targetObjectVersionsByIndex,
        eventWeaponIds: ctx.eventWeaponIds,
        hostTargetId: ctx.hostTargetId,
        friendlyAnchor: ctx.playerId,
      });
      return;
    }
    case "finishDiscoverResolution": {
      const counts = (state.discoversResolvedThisTurn ??= {});
      const count = (counts[ctx.playerId] = (counts[ctx.playerId] ?? 0) + 1);
      fireTriggers(
        state,
        {
          event: "discoverResolved",
          sourceId: ctx.sourceId,
          eventCardId: ctx.sourceId,
          firstDiscoverThisTurn: count === 1,
        },
        { state, sourceId: ctx.sourceId, playerId: ctx.playerId },
      );
      return;
    }
    case "finishActionResolution": {
      if (
        state.cards[ctx.sourceId]?.zone === "standby" &&
        (ctx.sourceObjectVersion === undefined ||
          ctx.sourceObjectVersion === (state.cards[ctx.sourceId].objectVersion ?? 0))
      )
        moveCardToZone(
          state,
          ctx.sourceId,
          state.cards[ctx.sourceId].temporaryMods.some((m) => m.banishOnResolution)
            ? "banished"
            : "oblivion",
        );
      return;
    }
    case "finishTrapResolution": {
      const card = state.cards[ctx.sourceId];
      const beforeMove = card ? structuredClone(card) : undefined;
      if (
        !effect.abilityOnly &&
        card &&
        card.zone === "accessory" &&
        (ctx.sourceObjectVersion === undefined ||
          ctx.sourceObjectVersion === (card.objectVersion ?? 0))
      )
        moveCardToZone(state, card.instanceId, "oblivion");
      fireTriggers(
        state,
        {
          event: "trapResolved",
          sourceId: ctx.sourceId,
          eventCardId: ctx.sourceId,
          cardBeforeMove: beforeMove,
        },
        ctx,
      );
      return;
    }
    case "distract": {
      for (const id of resolveEffectTargets(state, effect.target, ctx)) {
        const card = state.cards[id];
        if (
          card.zone !== "clash" ||
          getDefinition(state, id).cardType !== "clash" ||
          card.distracted
        )
          continue;
        card.distracted = true;
        card.distractedThisTurn = true;
        logMove(state, {
          type: "effect.distract",
          message: `${getDefinition(state, id).name} is distracted.`,
          public: true,
        });
      }
      return;
    }
    case "diminish": {
      let firstDiminished: string | undefined;
      const previousMovedCount = ctx.movedCount;
      // Rule 410 - the top cards of the deck go straight to Oblivion.
      const amount = evaluateAmount(effect.amount, ctx);
      ctx.movedCount = 0;
      ctx.diminishedHadDiscover = false;
      const players = effect.target
        ? effectTargetPlayers(state, effect.target, ctx)
        : playerIdsFor(ctx, effect.controller);
      for (const playerId of players) {
        const ids: string[] = [];
        const seen = new Set<AcCardType>();
        const totals = (state.diminishedThisTurn ??= {});
        const counts = (totals[playerId] ??= { clash: 0, nonClash: 0 });
        for (let i = 0; i < amount; i += 1) {
          const deck = state.deckOrder[playerId];
          const topId = deck[0];
          if (!topId) break;
          const definition = getDefinition(state, topId);
          const hasDiscover =
            definition.abilities?.some(
              (ability) =>
                ability.kind === "triggered" &&
                ability.trigger.event === "diminished" &&
                !ability.observer,
            ) || /(?:^|\n)\s*Discover\s*:/i.test(definition.text ?? "");
          ctx.diminishedHadDiscover ||= hasDiscover;
          deck.shift();
          moveCardToZone(state, topId, "oblivion");
          ctx.movedCount += 1;
          firstDiminished ??= topId;
          ids.push(topId);
        }
        // 704.30c-d: first finish the entire move. Each printed Discover then
        // enters normal APNAP order. Observers of "one or more" see one batch.
        const diminishedCount = ids.length;
        for (const id of ids) {
          const type = getDefinition(state, id).cardType;
          const category = type === "clash" ? "clash" : "nonClash";
          const firstDiminishedCategoryThisTurn = counts[category]++ === 0 ? category : undefined;
          fireTriggers(
            state,
            {
              event: "diminished",
              sourceId: id,
              eventCardId: id,
              ...(id === ids[0]
                ? {
                    diminishedBatch: Object.fromEntries(
                      ids.map((k) => [k, state.cards[k].objectVersion ?? 0]),
                    ),
                  }
                : {}),
              firstOfTypeInBatch: !seen.has(type),
              firstDiminishedCategoryThisTurn,
            },
            { state, playerId, sourceId: id },
            { includeSources: [id] },
          );
          seen.add(type);
        }
        logMove(state, {
          playerId,
          type: "effect.diminish",
          public: true,
          message: `${state.players[playerId].name} diminishes ${diminishedCount} ${diminishedCount === 1 ? "card" : "cards"}${diminishedCount !== amount ? ` (${amount} requested)` : ""}.`,
        });
        if (effect.thenChoose && ids.length === amount && amount > 0) {
          const effects = effect.thenChoose;
          executeEffects(
            [
              {
                type: "chooseOne",
                duringResolution: true,
                prompt: "Choose a diminished card",
                options: ids.map((id) => ({
                  label: getDefinition(state, id).name,
                  cardId: id,
                  effects: [{ type: "resolveSelected", cardIds: [id], effects }],
                })),
              },
            ],
            ctx,
          );
        }
      }
      if (effect.preserveMovedCount) ctx.movedCount = previousMovedCount;
      return effect.bind && firstDiminished ? { [effect.bind]: firstDiminished } : undefined;
    }
    case "shuffleDeck": {
      for (const playerId of playerIdsFor(ctx, effect.controller)) {
        shuffleInPlace(state, state.deckOrder[playerId]);
        logMove(state, {
          playerId,
          type: "effect.shuffle",
          public: true,
          message: `${state.players[playerId].name} shuffles their deck.`,
        });
      }
      return;
    }
    case "putTopIntoResource": {
      const amount = Math.max(0, Math.floor(evaluateAmount(effect.amount, ctx)));
      ctx.movedCount = 0;
      for (const playerId of playerIdsFor(ctx, effect.controller)) {
        for (let index = 0; index < amount; index++) {
          const top = state.deckOrder[playerId].shift();
          if (!top) break;
          if (isMoveGuarded(state, top, playerId, "resource")) {
            moveCardToZone(state, top, "oblivion", playerId, "send");
            continue;
          }
          moveCardToZone(state, top, "resource");
          const card = state.cards[top];
          card.controller = playerId;
          card.ready = !effect.engaged;
          card.faceDown = setsResourcesFaceDown(state, playerId);
          ctx.movedCount += 1;
          logMove(state, {
            type: "effect.putTopIntoResource",
            playerId,
            message: `${card.faceDown ? "A card" : getDefinition(state, top).name} is put from the top of the deck into the Resource Zone ${card.ready ? "ready" : "engaged"}.`,
            public: true,
          });
        }
      }
      return;
    }
    case "tutor": {
      ctx.movedCount = 0;
      ctx.movedResourceCostTotal = 0;
      // Rule 410 - search the matching zones for matching cards and move
      // them. The deck keeps its draw order (front = top); other zones are
      // scanned in instance order.
      //
      // Rule 603 - a Discover ability ("Put this card into play/hand")
      // targets the diminished card itself: the event card moves without a
      // zone search.
      if (
        effect.target.type !== "card" &&
        effect.target.type !== "eventCard" &&
        effect.target.type !== "source" &&
        effect.target.type !== "bound" &&
        effect.target.type !== "selected" &&
        effect.target.type !== "declared"
      ) {
        return;
      }
      const playerIds = playerIdsFor(ctx, effect.controller);
      const amount = evaluateAmount(effect.amount ?? 1, ctx);
      const destZone =
        effect.destination === "hand"
          ? "hand"
          : effect.destination === "accessoryZone"
            ? "accessory"
            : effect.destination === "clashground"
              ? "clashground"
              : effect.destination === "clash"
                ? "clash"
                : effect.destination === "oblivion"
                  ? "oblivion"
                  : effect.destination === "resource"
                    ? "resource"
                    : "deck";
      const deferredEntries: (() => void)[] = [];
      let returnedClash = false;
      const moveFound = (cardId: string, playerId: PlayerId, deferEntries = false): void => {
        if (!state.cards[cardId] || state.cards[cardId].tokenLeftPlay) return;
        if (
          effect.graftToSource &&
          (destZone !== "clash" ||
            !hasGraft(getDefinition(state, cardId)) ||
            !resolveEffectTargets(state, { type: "source", zones: ["clash"] }, ctx).includes(
              ctx.sourceId,
            ) ||
            getDefinition(state, ctx.sourceId).cardType !== "clash" ||
            !canAddWeaponAttachment(state, ctx.sourceId, cardId))
        )
          return;
        // 400.4b/405.1: only a Clashground may enter the Clashground Zone.
        if (destZone === "clashground" && getDefinition(state, cardId).cardType !== "clashground")
          return;

        if (destZone !== "deck" && isMoveGuarded(state, cardId, playerId, destZone)) {
          return;
        }
        state.deckOrder[state.cards[cardId].owner] = state.deckOrder[
          state.cards[cardId].owner
        ].filter((id) => id !== cardId);
        const fromZone = state.cards[cardId].zone;
        const fromOblivion = fromZone === "oblivion";
        const controllerBeforeMove = state.cards[cardId].controller;
        const replacedOpposingClashground =
          destZone === "clashground" &&
          Object.values(state.cards).some(
            (card) => card.zone === "clashground" && card.controller !== playerId,
          );
        if (destZone === "clashground") {
          // 302.4: recovery also replaces the one active Clashground.
          for (const active of Object.values(state.cards)) {
            if (active.instanceId !== cardId && active.zone === "clashground")
              moveCardToZone(state, active.instanceId, "oblivion", playerId, "send");
          }
        }
        moveCardToZone(state, cardId, destZone);
        if (state.cards[cardId].zone !== destZone || state.cards[cardId].tokenLeftPlay) return;
        ctx.movedCount = (ctx.movedCount ?? 0) + 1;
        const movedDefinition = getDefinition(state, cardId);
        if (
          !returnedClash &&
          destZone === "hand" &&
          fromZone === "clash" &&
          movedDefinition.cardType === "clash"
        ) {
          returnedClash = true;
          recordClashReturn(ctx, cardId);
        }
        ctx.movedResourceCostTotal =
          (ctx.movedResourceCostTotal ?? 0) +
          (movedDefinition.cardType === "contender" ? 0 : movedDefinition.cost.total);
        if (destZone === "deck") {
          const order =
            state.deckOrder[
              effect.destination === "secondFromTop" ? state.cards[cardId].owner : playerId
            ];
          if (effect.destination === "secondFromTop") order.splice(1, 0, cardId);
          else if (effect.destination === "topOfDeck") order.unshift(cardId);
          else order.push(cardId);
          if (
            effect.destination === "bottomOfDeck" &&
            fromZone === "clash" &&
            movedDefinition.cardType === "clash"
          )
            fireTriggers(
              state,
              {
                event: "clashPutOnBottomFromPlay",
                eventCardId: cardId,
                eventPlayerId: controllerBeforeMove,
              },
              ctx,
            );
        }
        if (destZone === "resource") {
          // Rule 408.2: Resource Zone entries are ready unless text says engaged.
          const card = state.cards[cardId];
          card.controller = playerId;
          card.ready = !(effect.enterEngaged ?? false);
          card.faceDown = setsResourcesFaceDown(state, playerId);
          if (
            effect.countsAsResourceDeployment &&
            state.phase.name === "expansion" &&
            state.phase.step === "resource" &&
            playerId === state.activePlayer
          )
            state.phase = { name: "primary" };
        }
        if (destZone === "clash" || destZone === "accessory" || destZone === "clashground") {
          // A card put into play enters ready and counts as having
          // entered this turn (301.4, 704.12b).
          const card = state.cards[cardId];
          card.controller = playerId;
          card.ready = !(effect.enterEngaged ?? false);
          card.faceDown = false;
          card.enteredPlayOnTurn = state.turnNumber;
          if (card.owner !== playerId) recordControlGift(ctx, card);
          if (effect.graftToSource) card.attachedTo = ctx.sourceId;
          if (effect.enterAttachedTo) card.attachedTo = effect.enterAttachedTo;
          if (effect.banishAtEndOfTurn || effect.banishAtEndOfThisTurn)
            state.endOfTurnBanishes.push({
              ...(effect.banishAtEndOfThisTurn ? { thisTurn: true as const } : {}),
              zone: destZone,
              cardId,
              objectVersion: card.objectVersion ?? 0,
              controller: ctx.resolvedController ?? ctx.playerId,
              sourceId: ctx.sourceId,
            });
          if (
            destZone === "clash" &&
            fromZone !== "clash" &&
            getDefinition(state, cardId).cardType === "clash"
          )
            state.clashEnteredThisTurn[playerId] += 1;
          if (fromOblivion) {
            const trigger = () =>
              fireTriggers(
                state,
                { event: "returnedFromOblivion", sourceId: cardId, eventCardId: cardId },
                { state, playerId, sourceId: cardId },
              );
            if (deferEntries) deferredEntries.push(trigger);
            else trigger();
          }
        }
        if (destZone === "clash" || destZone === "accessory" || destZone === "clashground") {
          logMove(state, {
            type: "effect.putIntoPlay",
            public: true,
            message: `${getDefinition(state, cardId).name} is put into play.`,
          });
          if (effect.graftToSource || effect.enterAttachedTo) {
            const attach = () =>
              fireTriggers(
                state,
                { event: "attached", sourceId: cardId, eventCardId: cardId },
                { state, playerId, sourceId: cardId },
              );
            if (deferEntries) deferredEntries.push(attach);
            else attach();
          }
          // "Cards that enter play this way lose all effects and abilities
          // until end of turn" — the tutor can suppress its entries.
          if (effect.suppressUntilEndOfTurn && canLoseAbilities(state, cardId)) {
            state.cards[cardId].temporaryMods.push(abilitySuppressionMod(state, cardId));
          }
          if (effect.afterEntering)
            executeEffects(effect.afterEntering, { ...ctx, selectedCardIds: [cardId] });
          // "Put into play" is entering play (rule 603): Accessory Zone
          // entries fire their Enter triggers just like Clash Zone ones.
          const trigger = () =>
            fireTriggers(
              state,
              { event: "enterPlay", sourceId: cardId, fromZone, replacedOpposingClashground },
              { state, playerId, sourceId: cardId },
            );
          if (deferEntries) deferredEntries.push(trigger);
          else trigger();
        }
      };
      if (
        effect.target.type === "eventCard" ||
        effect.target.type === "source" ||
        effect.target.type === "bound"
      ) {
        const cardId = resolveEffectTargets(state, effect.target, ctx)[0];
        if (cardId && state.cards[cardId]) {
          // A printed "into your zone" entry belongs to the effect's chosen
          // player, even when that player controls a card owned by the opponent.
          const destinationPlayer =
            (destZone === "clash" ||
              destZone === "accessory" ||
              destZone === "clashground" ||
              destZone === "resource") &&
            playerIds.length === 1
              ? playerIds[0]
              : state.cards[cardId].owner;
          moveFound(cardId, destinationPlayer);
        }
        return;
      }
      if (effect.target.type === "selected" || effect.target.type === "declared") {
        for (const id of resolveEffectTargets(state, effect.target, ctx))
          moveFound(id, playerIds.length === 1 ? playerIds[0] : ctx.playerId, true);
        // Simultaneous entries see every newly entered permanent (603.6).
        for (const trigger of deferredEntries) trigger();
        return;
      }
      const searchZones = effect.target.zones ?? ["deck"];
      if (effect.target.chosen) {
        for (const cardId of resolveEffectTargets(state, effect.target, ctx).slice(0, amount)) {
          moveFound(cardId, playerIds.length === 1 ? playerIds[0] : ctx.playerId);
        }
        if (effect.shuffleAfter)
          for (const playerId of playerIds) shuffleInPlace(state, state.deckOrder[playerId]);
        return;
      }
      for (const playerId of playerIds) {
        const found: string[] = [];
        const deck = state.deckOrder[playerId];
        if (effect.fromTop !== undefined && effect.target.type === "card" && deck) {
          // "Look at the top N cards of your deck" (rule 606.3: as many as
          // remain): only the window is eligible. Taken cards leave the
          // window; the looked-at cards that were not taken go to the bottom
          // of the deck. When nothing eligible is in the window, the look
          // reveals nothing and the deck is untouched.
          const selector = effect.target;
          const snapshot = [...deck];
          const windowIds = snapshot.slice(0, effect.fromTop);
          const eligible = windowIds.filter((cardId) => {
            const card = state.cards[cardId];
            return (
              card !== undefined &&
              !card.faceDown &&
              matchesCardSelector(state, selector, card, playerId) &&
              !isMoveGuarded(state, cardId, playerId, destZone)
            );
          });
          const taken = eligible.slice(0, Math.max(0, evaluateAmount(effect.amount ?? 1, ctx)));
          if (taken.length > 0) {
            for (const cardId of taken) moveFound(cardId, playerId);
            const takenSet = new Set(taken);
            const windowSet = new Set(windowIds);
            const rest = snapshot.filter((cardId) => !windowSet.has(cardId));
            const remainingLooked = windowIds.filter((cardId) => !takenSet.has(cardId));
            state.deckOrder[playerId] = [...rest, ...remainingLooked];
          }
          continue;
        }
        if (searchZones.includes("deck") && deck) {
          const kept: string[] = [];
          for (const cardId of deck) {
            if (found.length >= amount) {
              kept.push(cardId);
              continue;
            }
            const card = state.cards[cardId];
            if (!card || card.faceDown) {
              kept.push(cardId);
              continue;
            }
            if (
              matchesCardSelector(state, effect.target, card, playerId) &&
              // 704.15d: ordinary search effects cannot find Unrivaled cards.
              (effect.allowUnrivaled || !effectiveKeywords(state, cardId).includes("unrivaled")) &&
              !isMoveGuarded(state, cardId, playerId, destZone)
            ) {
              found.push(cardId);
            } else {
              kept.push(cardId);
            }
          }
          state.deckOrder[playerId] = kept;
        }
        const otherZones: string[] = searchZones.filter((zone) => zone !== "deck");
        if (found.length < amount && otherZones.length > 0) {
          for (const card of Object.values(state.cards)) {
            if (found.length >= amount) break;
            if (card.controller !== playerId) continue;
            // Set face-down cards are skipped — except the source itself
            // (a set Ambush card putting itself into play).
            if (card.faceDown && card.instanceId !== ctx.sourceId) continue;
            if (!otherZones.includes(card.zone)) continue;
            // excludeSelf keeps the source card out of its own search.
            if (effect.target.excludeSelf && card.instanceId === ctx.sourceId) continue;
            if (!matchesCardSelector(state, effect.target, card, playerId)) continue;
            if (isMoveGuarded(state, card.instanceId, playerId, destZone)) continue;
            found.push(card.instanceId);
          }
        }
        for (const cardId of found) {
          moveFound(cardId, playerId);
        }
        if (effect.shuffleAfter && state.deckOrder[playerId]) {
          // "Each player then shuffles their deck."
          shuffleInPlace(state, state.deckOrder[playerId]);
        }
      }
      return;
    }
    case "nextAttachCostReduction": {
      const reductions = state.nextAttachReduction[ctx.playerId] ?? {};
      reductions[effect.color] = (reductions[effect.color] ?? 0) + Math.max(0, effect.amount);
      state.nextAttachReduction[ctx.playerId] = reductions;
      return;
    }
    case "nextClashPipSubstitution": {
      const current = (state.nextClashPipSubstitution ??= {});
      current[ctx.playerId] = {
        color: effect.color,
        healthLoss: effect.healthLoss,
        sourceId: ctx.sourceId,
      };
      return;
    }
    case "nextCostReduction": {
      // One-shot play-cost reduction, consumed by the first matching play
      // this turn (rule 115.4).
      const [playerId] = playerIdsFor(ctx, effect.controller);
      if (playerId) {
        state.nextReduction[playerId].push({
          ...(effect.playAtZero ? { playAtZero: true } : {}),
          cardAlternatives: effect.cardAlternatives,
          amount: Math.max(0, Math.floor(evaluateAmount(effect.amount, ctx))),
          color: effect.color,
          cardTypes: effect.cardTypes,
          actionSubtypes: effect.actionSubtypes,
          scope: effect.scope,
          nameIncludes: effect.nameIncludes,
          planets: effect.planets,
          expiresAtTurn: effect.untilEndOfTurn ? state.turnNumber : undefined,
        });
      }
      return;
    }
    case "eachPlayerMayDiscard": {
      // "Each player may discard a card. If they don't, that player's
      // Contender loses N health" — both players choose in turn order; the
      // penalty grows while the Portal is open.
      const penalty = state.portalOpen ? (effect.portalPenalty ?? effect.penalty) : effect.penalty;
      for (const playerId of ["player-one", "player-two"] as PlayerId[]) {
        state.pendingChoices.push({
          id: `choice-${state.nextChoiceNumber++}`,
          kind: "option",
          playerId,
          sourceId: ctx.sourceId,
          resolvedController: ctx.resolvedController,
          declaredTargetIds: ctx.declaredTargetIds,
          prompt: "Discard a card?",
          options: [
            { id: "yes", label: "Discard a card" },
            { id: "no", label: "Lose health instead" },
          ],
          effects: [{ type: "discard", controller: "friendly", amount: 1 }],
          declineEffects: [{ type: "loseHealth", controller: "friendly", amount: penalty }],
          bindings: ctx.bindings,
          initialAttackSnapshots: ctx.initialAttackSnapshots,
          targetId: ctx.targetId,
          eventCardId: ctx.eventCardId,
          eventCardObjectVersion: ctx.eventCardObjectVersion,
          eventSourceId: ctx.eventSourceId,
          eventAmount: ctx.eventAmount,
          answeredPlayInitialCost: ctx.answeredPlayInitialCost,
          drawnAtPlay: ctx.drawnAtPlay,
          playCostTotal: ctx.playCostTotal,
          paidResourceIds: ctx.paidResourceIds,
          paidResourceColors: ctx.paidResourceColors,
          playedFrom: ctx.playedFrom,
          answeredStandbyId: ctx.answeredStandbyId,
          answeredTargets: ctx.answeredTargets,
          sourceObjectVersion: ctx.sourceObjectVersion,
          sourceReferenceObjectVersion: ctx.sourceReferenceObjectVersion,
          sourceHostReference: ctx.sourceHostReference,
          targetObjectVersions: ctx.targetObjectVersions,
          targetObjectVersionsByIndex: ctx.targetObjectVersionsByIndex,
          eventWeaponIds: ctx.eventWeaponIds,
          hostTargetId: ctx.hostTargetId,
        });
      }
      return;
    }
    case "detachAfterClash": {
      if (!state.clash) return;
      for (const cardId of resolveEffectTargets(state, effect.target, ctx)) {
        const card = state.cards[cardId];
        if (!card || !isInPlayZone(card)) continue;
        card.detachAfterClash = [
          ...(card.detachAfterClash ?? []),
          { sourceId: ctx.sourceId, playerId: ctx.playerId },
        ];
        logMove(state, {
          type: "effect.detachAfterClash",
          playerId: ctx.playerId,
          message: `${getDefinition(state, cardId).name} will unattach at the end of this Clash.`,
          public: true,
        });
      }
      return;
    }
    case "detach": {
      // 305.9: unattachment clears the host link and returns the Weapon to
      // its controller's Accessory Zone. A card effect requires no attach payment.
      const hosts = resolveEffectTargets(state, effect.target, ctx);
      const targets = effect.attachedWeapons
        ? Object.values(state.cards)
            .filter(
              (card) =>
                card.attachedTo !== undefined &&
                hosts.includes(card.attachedTo) &&
                getDefinition(state, card.instanceId).cardType === "accessory" &&
                matchesSubtypes(getDefinition(state, card.instanceId), ["weapon"]),
            )
            .map((card) => card.instanceId)
        : hosts;
      let bindings = ctx.bindings;
      let detached = false;
      for (const targetId of targets) {
        const weapon = state.cards[targetId];
        if (!weapon || !weapon.attachedTo) continue;
        if (isAttachedEmpowerment(state, weapon)) continue;
        if (effect.detachedHostBinding && !detached)
          bindings = { ...ctx.bindings, [effect.detachedHostBinding]: weapon.attachedTo };
        detached = true;
        detachCard(state, weapon, ctx.resolvedController ?? ctx.playerId);
        logMove(state, {
          type: "effect.detach",
          playerId: ctx.playerId,
          message: `${getDefinition(state, targetId).name} detaches.`,
          public: true,
        });
      }
      if (detached && effect.thenIfDetached)
        executeEffects(effect.thenIfDetached, { ...ctx, bindings });
      return;
    }
    case "optionalAttach": {
      const weapons = resolveEffectTargets(state, effect.weapon, ctx);
      const hosts = resolveEffectTargets(state, effect.host, ctx);
      const eligible = (id: string, hostId: string) => {
        if (effect.fromHandIncludingGraft) {
          if (state.cards[id].zone !== "hand") return false;
          const def = getDefinition(state, id);
          if (def.cardType === "clash")
            return (
              hasGraft(def) &&
              getDefinition(state, hostId).cardType === "clash" &&
              canAddWeaponAttachment(state, hostId, id)
            );
        }
        return canAttachByEffect(id, hostId, ctx, effect.transferInClash);
      };
      const payments = (weaponId: string) =>
        state.cards[weaponId]?.zone === "accessory"
          ? attachmentPrices(state, weaponId, ctx.playerId).filter((price) => price.payable)
          : [];
      if (effect.selection) {
        const { weaponId, hostId } = effect.selection;
        const price = effect.payAttachCost
          ? payments(weaponId).find(
              (entry) =>
                entry.option === (effect.selection?.costOption ?? "main") &&
                entry.spendTemper === effect.selection?.spendTemper &&
                entry.diminishForAttach === effect.selection?.diminishForAttach &&
                entry.sendForAttachId === effect.selection?.sendForAttachId &&
                sameBanishPayment(entry.banishForAttachIds, effect.selection?.banishForAttachIds) &&
                entry.spendTemperCount === effect.selection?.spendTemperCount &&
                sameAttachPayment(entry.spendCounters, effect.selection?.spendCounters),
            )
          : undefined;
        if (
          weapons.includes(weaponId) &&
          hosts.includes(hostId) &&
          eligible(weaponId, hostId) &&
          (!effect.payAttachCost || price)
        ) {
          if (effect.fromHandIncludingGraft) {
            executeEffects(
              [
                {
                  type: "tutor",
                  target: { type: "selected", zones: ["hand"] },
                  controller: "friendly",
                  destination:
                    getDefinition(state, hostId).cardType === "contender"
                      ? "accessoryZone"
                      : "clash",
                  enterAttachedTo: hostId,
                },
              ],
              { ...ctx, selectedCardIds: [weaponId] },
            );
            return;
          }
          if (price?.sendForAttachId === hostId) return;
          if (price) {
            if (payAttachmentPrice(state, weaponId, ctx.playerId, price)) return;
            state.nextAttachReduction[ctx.playerId] = undefined;
          }
          executeEffects(
            [
              {
                type: "attach",
                transferInClash: effect.transferInClash,
                weapon: { type: "selected" },
                host: effect.host,
                chooseHost: true,
                selectedHostId: hostId,
                ...(effect.payAttachCost ? { costPaid: true } : {}),
              },
            ],
            {
              ...ctx,
              selectedCardIds: [weaponId],
              hostTargetId: hostId,
            },
          );
          if (state.cards[weaponId]?.attachedTo === hostId)
            executeEffects(effect.then ?? [], {
              ...ctx,
              selectedCardIds: [hostId],
              hostTargetId: hostId,
            });
        } else executeEffects(effect.otherwise ?? [], ctx);
        return;
      }
      const options = weapons.flatMap((weaponId) =>
        hosts
          .filter((hostId) => eligible(weaponId, hostId))
          .flatMap((hostId) => {
            const label = `${getDefinition(state, weaponId).name} to ${getDefinition(state, hostId).name}`;
            const options = effect.payAttachCost
              ? payments(weaponId).filter((price) => price.sendForAttachId !== hostId)
              : [undefined];
            return options.map((price) => ({
              label:
                !price ||
                (options.length === 1 &&
                  !price.sendForAttachId &&
                  !price.diminishForAttach &&
                  !price.banishForAttachIds)
                  ? label
                  : label +
                    " (" +
                    (price.spendTemper
                      ? "spend " +
                        (price.spendTemperCount ?? 1) +
                        " Temper on " +
                        price.spendTemper +
                        ", "
                      : "") +
                    (price.spendCounters
                      ? "remove " +
                        price.spendCounters.counters.join(" and ") +
                        " from " +
                        getDefinition(state, price.spendCounters.cardId).name +
                        ", "
                      : "") +
                    (price.banishForAttachIds
                      ? "banish " +
                        price.banishForAttachIds
                          .map((id) => getDefinition(state, id).name + " (" + id + ")")
                          .join(", ") +
                        ", "
                      : "") +
                    (price.diminishForAttach ? `diminish ${price.diminishForAttach}, ` : "") +
                    (price.sendForAttachId
                      ? `send ${getDefinition(state, price.sendForAttachId).name} (${price.sendForAttachId}), `
                      : "") +
                    (Object.entries(price.pips)
                      .filter(([, n]) => n)
                      .map(([color, n]) => n + " " + color)
                      .join(", ") || "free") +
                    ")",
              effects: [
                {
                  ...effect,
                  selection: {
                    weaponId,
                    hostId,
                    costOption: price?.option,
                    spendTemper: price?.spendTemper,
                    spendTemperCount: price?.spendTemperCount,
                    spendCounters: price?.spendCounters,
                    diminishForAttach: price?.diminishForAttach,
                    sendForAttachId: price?.sendForAttachId,
                    banishForAttachIds: price?.banishForAttachIds,
                  },
                },
              ],
            }));
          }),
      );
      if (!options.length) {
        executeEffects(effect.otherwise ?? [], ctx);
        return;
      }
      executeEffects(
        [
          {
            type: "chooseOne",
            prompt: effect.payAttachCost
              ? "Pay the Weapon's attach cost to attach it?"
              : "Attach a Weapon without paying its attach cost?",
            options: effect.required
              ? options
              : [...options, { label: "Do not attach", effects: effect.otherwise ?? [] }],
          },
        ],
        ctx,
      );
      return;
    }
    case "attach": {
      // "Attach a Weapon ... to this card without paying its attach cost":
      // payment is handled by an optional paid attachment before this move.
      // An occupied host stops the attachment (rule 305.10).
      // Declared and bound hosts carry their own identity. Legacy chosen hosts
      // use the second target, after the chosen Weapon (113.6b).
      const legacyHost = !effect.host || (effect.host.type === "card" && effect.host.chosen);
      let hostIds =
        legacyHost && ctx.hostTargetId
          ? [ctx.hostTargetId]
          : effect.host
            ? resolveEffectTargets(state, effect.host, ctx)
            : [ctx.sourceId];
      if (legacyHost && ctx.hostTargetId) {
        const version =
          ctx.targetObjectVersionsByIndex?.[1] ?? ctx.targetObjectVersions?.[ctx.hostTargetId];
        if (
          version !== undefined &&
          version !== (state.cards[ctx.hostTargetId]?.objectVersion ?? 0)
        )
          hostIds = [];
      }
      if (effect.chooseHost) {
        const weaponIds = resolveEffectTargets(state, effect.weapon, ctx);
        hostIds = hostIds.filter((id) =>
          weaponIds.some((weaponId) =>
            canAttachByEffect(weaponId, id, ctx, effect.transferInClash),
          ),
        );
        if (effect.selectedHostId) hostIds = hostIds.filter((id) => id === effect.selectedHostId);
        else if (hostIds.length > 1) {
          executeEffects(
            [
              {
                type: "chooseOne",
                prompt: "Choose which targeted Clash card gets the Weapon",
                options: hostIds.map((id) => ({
                  label: getDefinition(state, id).name,
                  effects: [{ ...effect, selectedHostId: id }],
                })),
              },
            ],
            ctx,
          );
          return;
        }
      }
      const hostId = hostIds[0];
      const host = hostId !== undefined ? state.cards[hostId] : undefined;
      if (!host) {
        executeEffects(effect.otherwise ?? [], ctx);
        return;
      }
      let attached = false;
      for (const weaponId of resolveEffectTargets(state, effect.weapon, ctx)) {
        if (!canAttachByEffect(weaponId, hostId, ctx, effect.transferInClash)) continue;
        const weapon = state.cards[weaponId];
        const weaponDefinition = getDefinition(state, weaponId);
        if (weaponDefinition.cardType !== "accessory") continue;
        state.nextAttachReduction[weapon.controller] = undefined;
        const healthLoss = weaponDefinition.conditionalAttachCost?.healthLoss;
        if (
          effect.costPaid &&
          healthLoss &&
          !resolveEffectTargets(state, healthLoss.unlessHost, ctx).includes(hostId)
        )
          loseContenderHealth(state, ctx.playerId, healthLoss.amount, weaponId);
        weapon.attachedTo = host.instanceId;
        attached = true;
        if (weaponDefinition.subtype === "weapon") {
          weapon.zone = "clash";
        }
        weapon.ready = true;
        logMove(state, {
          playerId: ctx.playerId,
          type: "effect.attach",
          message: `${weaponDefinition.name} attaches to ${getDefinition(state, hostId).name}${effect.costPaid ? " after paying its attach cost" : " without paying its attach cost"}.`,
          public: true,
        });
        fireTriggers(
          state,
          {
            event: "attached",
            sourceId: weaponId,
            eventCardId: weaponId,
            effectController: ctx.resolvedController ?? ctx.playerId,
          },
          { state, playerId: weapon.controller, sourceId: weaponId },
        );
      }
      executeEffects(attached ? (effect.then ?? []) : (effect.otherwise ?? []), ctx);
      return;
    }
    case "handToDeck": {
      // "Put all cards in your hand on the bottom/top of your deck": the
      // whole hand moves, keeping its order, and the count is stashed for a
      // following movedCount amount ("draw that many cards").
      ctx.movedCount = 0;
      for (const playerId of playerIdsFor(ctx, effect.controller)) {
        const hand = Object.values(state.cards)
          .filter((card) => card.controller === playerId && card.zone === "hand")
          .map((card) => card.instanceId);
        const order = state.deckOrder[playerId];
        if (effect.oneAtRandom && hand.length > 1)
          hand.splice(0, hand.length, hand[Math.floor(random(state) * hand.length)]);
        for (const cardId of hand) {
          moveCardToZone(state, cardId, "deck");
          if (effect.destination === "topOfDeck") order.unshift(cardId);
          else order.push(cardId);
        }
        ctx.movedCount += hand.length;
      }
      return;
    }
    case "optional": {
      if (
        effect.effects.length === 1 &&
        effect.effects[0].type === "activatePortal" &&
        isPortalSuppressed(state, ctx.playerId)
      )
        return;
      if (!modeCanMakeRequiredMove({ ...effect, label: effect.prompt }, ctx)) return;
      if (effect.cost?.kind === "engage" && !canPayEngageCost(effect.cost, ctx)) return;
      if (effect.cost?.kind === "removeCounters" && !canPayCounterCost(effect.cost, ctx)) return;
      // 605.2b: an impossible resource payment is not an available choice.
      if (
        effect.cost?.kind === "resources" &&
        !canPayCost(state, ctx.playerId, payableTriggerResources(state, effect.cost.cost, ctx))
      )
        return;
      state.pendingChoices.push({
        id: `choice-${state.nextChoiceNumber++}`,
        kind: "option",
        playerId: ctx.playerId,
        sourceId: ctx.sourceId,
        resolvedController: ctx.resolvedController,
        declaredTargetIds: ctx.declaredTargetIds,
        selectedCardIds: ctx.selectedCardIds,
        friendlyAnchor: ctx.friendlyAnchor,
        prompt: effect.prompt,
        options: [
          { id: "yes", label: "Yes" },
          { id: "no", label: "No" },
        ],
        effects: effect.effects,
        ...(effect.cost ? { cost: effect.cost } : {}),
        bindings: ctx.bindings,
        initialAttackSnapshots: ctx.initialAttackSnapshots,
        targetId: ctx.targetId,
        eventCardId: ctx.eventCardId,
        eventCardObjectVersion: ctx.eventCardObjectVersion,
        eventSourceId: ctx.eventSourceId,
        eventAmount: ctx.eventAmount,
        answeredPlayInitialCost: ctx.answeredPlayInitialCost,
        drawnAtPlay: ctx.drawnAtPlay,
        playCostTotal: ctx.playCostTotal,
        paidResourceIds: ctx.paidResourceIds,
        paidResourceColors: ctx.paidResourceColors,
        playedFrom: ctx.playedFrom,
        answeredStandbyId: ctx.answeredStandbyId,
        answeredTargets: ctx.answeredTargets,
        sourceObjectVersion: ctx.sourceObjectVersion,
        sourceReferenceObjectVersion: ctx.sourceReferenceObjectVersion,
        sourceHostReference: ctx.sourceHostReference,
        targetObjectVersions: ctx.targetObjectVersions,
        targetObjectVersionsByIndex: ctx.targetObjectVersionsByIndex,
        eventWeaponIds: ctx.eventWeaponIds,
        hostTargetId: ctx.hostTargetId,
      });
      return;
    }
    case "conditional": {
      const live = state.cards[ctx.sourceId];
      const retired = state.retiredTokens[ctx.sourceId];
      const card = live ?? (retired ? { ...retired, controller: ctx.playerId } : undefined);
      const source =
        card && ctx.resolvedController ? { ...card, controller: ctx.resolvedController } : card;
      if (source && conditionMet(state, effect.condition, source, ctx.eventCardId, ctx)) {
        executeEffects(effect.then, ctx);
      } else if (effect.otherwise) {
        executeEffects(effect.otherwise, ctx);
      }
      return;
    }
    case "createTokens": {
      const amount = evaluateAmount(effect.amount, ctx);
      const players = effect.target
        ? effectTargetPlayers(state, effect.target, ctx)
        : playerIdsFor(ctx, effect.controller ?? "friendly");
      const created: RuntimeCard[] = [];
      const effectController = ctx.resolvedController ?? ctx.playerId;
      // Track the event independently of equipment presence, attachment, or Portal state.
      // The first-time wording refers to the turn, not this permanent's lifetime.
      const creationKey = JSON.stringify([effect.token.cardType, effect.token.name]);
      state.tokenCreationEventsThisTurn ??= { "player-one": {}, "player-two": {} };
      const history = state.tokenCreationEventsThisTurn[effectController];
      const firstCreation = (history[creationKey] ?? 0) === 0;
      if (amount > 0 && players.length) history[creationKey] = (history[creationKey] ?? 0) + 1;
      for (const playerId of players) {
        let totalAmount = amount;
        if (amount > 0)
          for (const view of activeStaticAbilities(state)) {
            const bonus = view.ability.tokenCreationBonus;
            if (
              !bonus ||
              bonus.name !== effect.token.name ||
              bonus.cardType !== effect.token.cardType ||
              view.source.controller !== effectController ||
              (bonus.firstCreationEachTurn && !firstCreation)
            )
              continue;
            totalAmount += bonus.amount;
          }
        for (let i = 0; i < totalAmount; i += 1) {
          const token = createToken(state, playerId, effect.token);
          if (!token) continue;
          created.push(token);
          if (effect.freeActionThisTurn) token.freeActionTurn = state.turnNumber;
          if (effect.cannotAttackThisTurn)
            token.temporaryMods.push({ preventAttacking: true, expires: "endOfTurn" });
        }
      }
      // Tokens enter together. All entries and counts exist before observers.
      for (const token of created)
        fireTriggers(
          state,
          { event: "enterPlay", sourceId: token.instanceId },
          {
            state,
            playerId: token.controller,
            sourceId: token.instanceId,
          },
        );
      const total = created.length;
      for (const token of created) recordControlGift(ctx, token);
      ctx.createdTokenCount = total;
      logMove(state, {
        type: "effect.createTokens",
        message: `${total} ${effect.token.name} token${total === 1 ? "" : "s"} enter${total === 1 ? "s" : ""} play.${total > 0 && effect.cannotAttackThisTurn ? " Created tokens cannot attack this turn." : ""}`,
        public: true,
      });
      return effect.binding && created[0] ? { [effect.binding]: created[0].instanceId } : undefined;
    }
    case "chooseCount": {
      // "You may declare a number": the player declares 0..max, then `then`
      // resolves with the declaration readable as the chosenCount amount.
      const max = Math.max(0, evaluateAmount(effect.max, ctx));
      state.pendingChoices.push({
        id: `choice-${state.nextChoiceNumber++}`,
        kind: "count",
        playerId: playerIdsFor(ctx, effect.controller)[0] ?? ctx.playerId,
        sourceId: ctx.sourceId,
        resolvedController: ctx.resolvedController,
        declaredTargetIds: ctx.declaredTargetIds,
        selectedCardIds: ctx.selectedCardIds,
        friendlyAnchor: ctx.friendlyAnchor,
        prompt: effect.prompt ?? "Choose a number",
        max,
        then: effect.then,
        bindings: ctx.bindings,
        initialAttackSnapshots: ctx.initialAttackSnapshots,
        targetId: ctx.targetId,
        eventCardId: ctx.eventCardId,
        eventCardObjectVersion: ctx.eventCardObjectVersion,
        eventSourceId: ctx.eventSourceId,
        eventAmount: ctx.eventAmount,
        answeredPlayInitialCost: ctx.answeredPlayInitialCost,
        drawnAtPlay: ctx.drawnAtPlay,
        playCostTotal: ctx.playCostTotal,
        paidResourceIds: ctx.paidResourceIds,
        paidResourceColors: ctx.paidResourceColors,
        playedFrom: ctx.playedFrom,
        answeredStandbyId: ctx.answeredStandbyId,
        answeredTargets: ctx.answeredTargets,
        sourceObjectVersion: ctx.sourceObjectVersion,
        sourceReferenceObjectVersion: ctx.sourceReferenceObjectVersion,
        sourceHostReference: ctx.sourceHostReference,
        targetObjectVersions: ctx.targetObjectVersions,
        targetObjectVersionsByIndex: ctx.targetObjectVersionsByIndex,
        eventWeaponIds: ctx.eventWeaponIds,
        hostTargetId: ctx.hostTargetId,
      });
      return;
    }
    case "discardSelected": {
      const ids = [...new Set(ctx.selectedCardIds ?? [])].filter(
        (id) => state.cards[id]?.zone === "hand",
      );
      ctx.discardedCount = ids.length;
      discardCards(state, ids, ctx.sourceId);
      return;
    }
    case "lookAtHand": {
      for (const playerId of effectTargetPlayers(state, effect.target, ctx)) {
        const hand = discardCandidates(state, playerId);
        logMove(state, {
          playerId: ctx.playerId,
          type: "effect.lookAtHand",
          public: false,
          message: `Look at ${state.players[playerId].name}'s hand (${hand.length} cards): ${hand.map((id) => getDefinition(state, id).name).join(", ")}.`,
        });
      }
      return;
    }
    case "revealRandomToBottom": {
      for (const player of playerIdsFor(ctx, effect.controller)) {
        const hand = discardCandidates(state, player);
        if (!hand.length) continue;
        const id = hand[Math.floor(random(state) * hand.length)];
        revealCard(ctx, id, player);
        executeEffects(
          [{ type: "returnToDeckBottom", target: { type: "selected", zones: ["hand"] } }],
          { ...ctx, selectedCardIds: [id] },
        );
      }
      return;
    }
    case "revealHand": {
      for (const id of effectTargetPlayers(state, effect.target, ctx)) {
        const hand = discardCandidates(state, id);
        logMove(state, {
          playerId: id,
          type: "effect.revealHand",
          public: true,
          message: `${state.players[id].name} reveals their hand (${hand.length} cards).`,
        });
        for (const cardId of hand) revealCard(ctx, cardId, id);
      }
      return;
    }
    case "revealCards": {
      for (const cardId of resolveEffectTargets(state, effect.target, ctx)) {
        const card = state.cards[cardId];
        if (!card) continue;
        revealCard(ctx, cardId, ctx.playerId);
      }
      return;
    }
    case "revealTopPickGroups": {
      const revealed =
        effect.revealedCardIds ?? state.deckOrder[ctx.playerId].slice(0, effect.count);
      if (!effect.revealedCardIds) {
        for (const cardId of revealed) revealCard(ctx, cardId, ctx.playerId);
      }
      const completed = [...(effect.completedGroups ?? [])];
      const picked = effect.pickedCardIds ?? [];
      const options: { label: string; effects: readonly AcEffect[] }[] = [];
      for (const [index, group] of effect.groups.entries()) {
        if (completed.includes(index)) continue;
        const eligible = resolveEffectTargets(state, group.target, ctx).filter(
          (id) =>
            revealed.includes(id) &&
            !picked.includes(id) &&
            state.cards[id]?.zone === "deck" &&
            getDefinition(state, id).cardType === "clash" &&
            !isMoveGuarded(state, id, ctx.resolvedController ?? ctx.playerId, "clash"),
        );
        if (!eligible.length) {
          completed.push(index);
          continue;
        }
        for (const cardId of eligible)
          options.push({
            label: `${group.label}: ${getDefinition(state, cardId).name}`,
            effects: [
              {
                ...effect,
                revealedCardIds: revealed,
                completedGroups: [...completed, index],
                pickedCardIds: [...picked, cardId],
              },
            ],
          });
        options.push({
          label: `Take no ${group.label} card`,
          effects: [
            {
              ...effect,
              revealedCardIds: revealed,
              completedGroups: [...completed, index],
              pickedCardIds: picked,
            },
          ],
        });
      }
      if (options.length) {
        executeEffects(
          [
            {
              type: "chooseOne",
              prompt: "Choose a revealed Clash card, or decline an affiliation pick",
              options,
            },
          ],
          ctx,
        );
        return;
      }
      const source = state.cards[ctx.sourceId];
      const engaged = !!(
        effect.enterEngagedIf &&
        source &&
        conditionMet(state, effect.enterEngagedIf, source, ctx.eventCardId, ctx)
      );
      const entering = picked.filter(
        (id) =>
          revealed.includes(id) &&
          state.cards[id]?.zone === "deck" &&
          !isMoveGuarded(state, id, ctx.resolvedController ?? ctx.playerId, "clash"),
      );
      // 605.2e: both enter before any Enter observer is collected.
      state.deckOrder[ctx.playerId] = state.deckOrder[ctx.playerId].filter(
        (id) => !entering.includes(id),
      );
      for (const cardId of entering) {
        moveCardToZone(state, cardId, "clash");
        const card = state.cards[cardId];
        card.controller = ctx.playerId;
        card.faceDown = false;
        card.ready = !engaged;
        card.enteredPlayOnTurn = state.turnNumber;
        state.clashEnteredThisTurn[ctx.playerId] += 1;
        logMove(state, {
          playerId: ctx.playerId,
          type: "effect.put",
          message: `${getDefinition(state, cardId).name} enters the Clash Zone ${engaged ? "engaged" : "ready"}.`,
          public: true,
        });
      }
      for (const cardId of entering)
        fireTriggers(
          state,
          { event: "enterPlay", sourceId: cardId, fromZone: "deck" },
          { state, playerId: ctx.playerId, sourceId: cardId },
        );
      executeEffects(
        [
          {
            type: "orderDeckCards",
            bottomOnly: true,
            remaining: revealed.filter((id) => state.cards[id]?.zone === "deck"),
            top: [],
            bottom: [],
            then: [],
          },
        ],
        ctx,
      );
      return;
    }
    case "lookTopCard": {
      const playerId = effect.controller === "friendly" ? ctx.playerId : opponentOf(ctx.playerId);
      const cardId = state.deckOrder[playerId][0];
      if (!cardId) return { [effect.binding]: "" };
      logMove(state, {
        playerId: ctx.playerId,
        type: "effect.look",
        message: `${getDefinition(state, cardId).name} is looked at.`,
        public: false,
      });
      return { [effect.binding]: cardId };
    }
    case "revealTop": {
      // "Reveal the top N cards of your deck": the revealed window is the
      // deck's top `count` in draw order. The first matching cards move to
      // the pick destination; every other revealed card moves to remainder.
      let firstRevealed: string | undefined;
      const count = evaluateAmount(effect.count, ctx);
      const players = effect.target
        ? effectTargetPlayers(state, effect.target, ctx)
        : playerIdsFor(ctx, effect.controller);
      for (const playerId of players) {
        const deck = state.deckOrder[playerId];
        if (!deck) continue;
        const revealed = deck.slice(0, count);
        for (const cardId of revealed) revealCard(ctx, cardId);
        if (firstRevealed === undefined) firstRevealed = revealed[0];
        const picked: string[] = [];
        if (effect.pick) {
          const amount = evaluateAmount(effect.pick.amount ?? 1, ctx);
          if (effect.pick.target.type === "card") {
            for (const cardId of revealed) {
              if (picked.length >= amount) break;
              const card = state.cards[cardId];
              if (!card) continue;
              if (!matchesCardSelector(state, effect.pick.target, card, playerId)) continue;
              const destination =
                effect.pick.destination === "clash"
                  ? "clash"
                  : effect.pick.destination === "accessoryZone"
                    ? "accessory"
                    : effect.pick.destination === "oblivion"
                      ? "oblivion"
                      : "hand";
              if (isMoveGuarded(state, cardId, playerId, destination)) continue;
              picked.push(cardId);
            }
          }
        }
        const remainder = revealed.filter((cardId) => !picked.includes(cardId));
        const destination =
          effect.pick?.destination === "hand"
            ? "hand"
            : effect.pick?.destination === "clash"
              ? "clash"
              : effect.pick?.destination === "oblivion"
                ? "oblivion"
                : effect.pick?.destination === "accessoryZone"
                  ? "accessory"
                  : undefined;
        for (const cardId of picked) {
          const index = deck.indexOf(cardId);
          if (index >= 0) deck.splice(index, 1);
          if (destination !== undefined) {
            moveCardToZone(state, cardId, destination);
            const card = state.cards[cardId];
            if (destination === "clash") {
              card.ready = !(effect.pick?.enterEngaged ?? false);
              card.faceDown = false;
              card.enteredPlayOnTurn = state.turnNumber;
              if (getDefinition(state, cardId).cardType === "clash")
                state.clashEnteredThisTurn[playerId] += 1;
              fireTriggers(
                state,
                { event: "enterPlay", sourceId: cardId, fromZone: "deck" },
                { state, playerId, sourceId: cardId },
              );
            } else if (destination === "accessory") {
              card.ready = true;
              card.faceDown = false;
              card.enteredPlayOnTurn = state.turnNumber;
              fireTriggers(
                state,
                { event: "enterPlay", sourceId: cardId, fromZone: "deck" },
                { state, playerId, sourceId: cardId },
              );
            }
          }
        }
        for (const cardId of remainder) {
          // Revealing a top window leaves unpicked cards in their original order.
          if (effect.remainder === "topOfDeck") continue;
          const index = deck.indexOf(cardId);
          if (index >= 0) deck.splice(index, 1);
          if (effect.remainder === "oblivion") {
            moveCardToZone(state, cardId, "oblivion");
          } else if (effect.remainder === "hand") {
            moveCardToZone(state, cardId, "hand");
          } else {
            moveCardToZone(state, cardId, "deck");
            state.deckOrder[playerId].push(cardId);
          }
        }
      }
      return effect.bind && firstRevealed ? { [effect.bind]: firstRevealed } : undefined;
    }
    case "grantAbility": {
      // Rule 504.8: the current Clash duration has already ended.
      if (effect.duration === "endOfClash" && !state.clash) return;
      for (const targetId of resolveEffectTargets(state, effect.target, ctx)) {
        state.cards[targetId]?.temporaryMods.push({
          grantedAbility:
            effect.usePaidResourcesAsX && effect.ability.kind === "triggered"
              ? {
                  ...effect.ability,
                  grantedXValue: ctx.paidResourceIds?.length ?? ctx.playCostTotal ?? 0,
                }
              : effect.ability,
          grantedAbilityId: `grant-${state.nextStandbyNumber++}`,
          expires: effect.duration ?? "permanent",
          ...(effect.duration === "endOfNextClashThisTurn" || effect.duration === "endOfNextClash"
            ? { skipCurrentClash: state.clash !== null }
            : {}),
        });
        logMove(state, {
          type: "effect.grantAbility",
          message: `${getDefinition(state, targetId).name} gains an ability.`,
          public: true,
        });
      }
      return;
    }
    case "forbidClashgroundPlays": {
      if (effect.controller === undefined && effect.duration === undefined) {
        state.clashgroundPlaysForbidden = true;
      } else {
        state.clashgroundPlayLocks.push({
          playerIds: playerIdsFor(ctx, effect.controller ?? "any"),
          grantedBy: ctx.playerId,
          expires: effect.duration ?? "permanent",
        });
      }
      logMove(state, {
        type: "effect.forbidClashgroundPlays",
        public: true,
        message:
          effect.duration === "startOfGrantedNextTurn"
            ? "Affected players cannot play Clashgrounds until the start of the effect controller's next turn."
            : "Players cannot play Clashgrounds for the rest of the game.",
      });
      return;
    }
    case "lockPortal": {
      // Rule 504.8: the current Clash duration has already ended.
      if (effect.duration === "endOfClash" && !state.clash) return;
      const source = state.cards[ctx.sourceId];
      if (source) {
        source.temporaryMods.push({
          suppressPortal: true,
          expires: effect.duration,
          ...(effect.duration === "endOfNextClashThisTurn" || effect.duration === "endOfNextClash"
            ? { skipCurrentClash: state.clash !== null }
            : {}),
        });
      }
      return;
    }
    case "requireObstruction": {
      if (effect.nextAttackThisTurn) {
        for (const id of resolveEffectTargets(state, effect.target, ctx)) {
          state.cards[id]?.temporaryMods.push({
            mustObstructNextAttackBy: ctx.playerId,
            expires: "endOfTurn",
          });
        }
        return;
      }
      // "Must obstruct this card if able": record the demand on the clash;
      // the Obstruct Step auto-declares listed cards that remain legal.
      const clash = state.clash;
      if (!clash) return;
      clash.requiredObstructorIds = [
        ...new Set([
          ...clash.requiredObstructorIds,
          ...resolveEffectTargets(state, effect.target, ctx),
        ]),
      ];
      return;
    }
    case "rollDie": {
      // Deterministic die: the match PRNG rolls 1..sides and the first
      // matching bucket resolves.
      const roll = Math.floor(random(state) * effect.sides) + 1;
      const bucket = effect.ranges.find((range) => roll <= range.max);
      logMove(state, {
        type: "effect.rollDie",
        message: `Rolled a d${effect.sides}: ${roll}.`,
        public: true,
      });
      if (bucket) executeEffects(bucket.effects, ctx);
      return;
    }
    case "winTheGame": {
      for (const playerId of playerIdsFor(ctx, effect.controller)) {
        loseGame(state, opponentOf(playerId), "cardEffect");
      }
      return;
    }
    case "optionalSendSourceAndCard": {
      const sourceId = ctx.sourceId;
      const candidates = optionalSendPartnerIds(state, effect, ctx);
      if (!candidates.length) return;
      executeEffects(
        [
          {
            type: "chooseOne",
            prompt: `Send ${getDefinition(state, sourceId).name} and another card to Oblivion?`,
            options: [
              ...candidates.map((cardId) => ({
                label: getDefinition(state, cardId).name,
                effects: [
                  {
                    type: "resolveSelected" as const,
                    cardIds: [sourceId, cardId],
                    effects: [
                      { type: "sendToOblivion" as const, target: { type: "selected" as const } },
                      {
                        type: "conditional" as const,
                        condition: { type: "movedCountAtLeast" as const, value: 2 },
                        then: effect.then,
                      },
                    ],
                  },
                ],
              })),
              { label: "Do not send", effects: [] },
            ],
          },
        ],
        ctx,
      );
      return;
    }
    case "optionalSendClashThenDamage": {
      // "The defending player may send a Clash card they control to
      // Oblivion. If they don't, deal N damage to that player's Contender."
      // The choice and both branches resolve from the defender's seat.
      const clash = state.clash;
      const targetCard = clash ? state.cards[clash.targetId] : undefined;
      const defenderId = targetCard?.controller ?? opponentOf(ctx.playerId);
      const theirClashCards = Object.values(state.cards).filter(
        (candidate) =>
          candidate.controller === defenderId &&
          candidate.zone === "clash" &&
          getDefinition(state, candidate.instanceId).cardType === "clash" &&
          !isMoveGuarded(state, candidate.instanceId, ctx.resolvedController ?? ctx.playerId),
      );
      if (theirClashCards.length === 0) {
        executeEffects(
          [
            {
              type: "dealDamage",
              target: {
                type: "contender",
                controller: defenderId === ctx.playerId ? "friendly" : "opponent",
              },
              amount: effect.penalty,
              damageType: effect.damageType ?? "non-clash",
            },
          ],
          ctx,
        );
        return;
      }
      state.pendingChoices.push({
        id: `choice-${state.nextChoiceNumber++}`,
        kind: "option",
        playerId: defenderId,
        sourceId: ctx.sourceId,
        resolvedController: ctx.resolvedController,
        declaredTargetIds: ctx.declaredTargetIds,
        selectedCardIds: ctx.selectedCardIds,
        friendlyAnchor: defenderId,
        prompt: "Send a Clash card you control to Oblivion?",
        options: [
          { id: "yes", label: "Send a Clash card" },
          { id: "no", label: "Have your Contender take the damage" },
        ],
        // The defender chooses a card; protection still checks the original effect controller.
        effects: [
          {
            type: "selectCards",
            prompt: "Choose a Clash card to send to Oblivion",
            target: {
              type: "card",
              controller: "friendly",
              cardTypes: ["clash"],
              zones: ["clash"],
            },
            moveRequirement: "sendOblivion",
            min: 1,
            max: 1,
            then: [
              { type: "sendToOblivion", target: { type: "selected" } },
              {
                type: "conditional",
                condition: { type: "movedCountAtLeast", value: 1 },
                then: [],
                otherwise: [
                  {
                    type: "dealDamage",
                    target: { type: "contender", controller: "friendly" },
                    amount: effect.penalty,
                    damageType: effect.damageType ?? "non-clash",
                  },
                ],
              },
            ],
          },
        ],
        declineEffects: [
          {
            type: "dealDamage",
            target: { type: "contender", controller: "friendly" },
            amount: effect.penalty,
            damageType: effect.damageType ?? "non-clash",
          },
        ],
        bindings: ctx.bindings,
        initialAttackSnapshots: ctx.initialAttackSnapshots,
        targetId: ctx.targetId,
        eventCardId: ctx.eventCardId,
        eventCardObjectVersion: ctx.eventCardObjectVersion,
        eventSourceId: ctx.eventSourceId,
        eventAmount: ctx.eventAmount,
        answeredPlayInitialCost: ctx.answeredPlayInitialCost,
        drawnAtPlay: ctx.drawnAtPlay,
        playCostTotal: ctx.playCostTotal,
        paidResourceIds: ctx.paidResourceIds,
        paidResourceColors: ctx.paidResourceColors,
        playedFrom: ctx.playedFrom,
        answeredStandbyId: ctx.answeredStandbyId,
        answeredTargets: ctx.answeredTargets,
        sourceObjectVersion: ctx.sourceObjectVersion,
        sourceReferenceObjectVersion: ctx.sourceReferenceObjectVersion,
        sourceHostReference: ctx.sourceHostReference,
        targetObjectVersions: ctx.targetObjectVersions,
        targetObjectVersionsByIndex: ctx.targetObjectVersionsByIndex,
        eventWeaponIds: ctx.eventWeaponIds,
        hostTargetId: ctx.hostTargetId,
      });
      return;
    }
    default: {
      const unreachable: never = effect;
      throw new Error(`Unhandled effect type: ${JSON.stringify(unreachable)}`);
    }
  }
}

/** Replayed Enter effects choose new targets instead of using the card's old play binding. */
function activeReplayAbilities(
  state: MatchState,
  cardId: string,
  event: "enterPlay" | "victory",
): Extract<AcAbility, { kind: "triggered" }>[] {
  return [
    ...(isSuppressed(state, cardId) ? [] : abilitiesOf(getDefinition(state, cardId))),
    ...grantedTriggerAbilities(state, cardId),
  ].filter(
    (ability): ability is Extract<AcAbility, { kind: "triggered" }> =>
      ability.kind === "triggered" && ability.trigger.event === event,
  );
}
function replayableEnterAbilities(state: MatchState, cardId: string) {
  const abilities = activeReplayAbilities(state, cardId, "enterPlay");
  const awe = keywordValue(state, cardId, "awe-factor");
  if (awe > 0)
    abilities.unshift({
      kind: "triggered",
      text: `Awe Factor ${awe}`,
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "modifyStats",
          target: { type: "card", controller: "opponent", cardTypes: ["clash"] },
          attack: -awe,
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    });
  return abilities;
}

function replayedTrigger(
  state: MatchState,
  cardId: string,
  ability: Extract<AcAbility, { kind: "triggered" }>,
  ctx: EffectContext,
): QueuedTrigger | undefined {
  const card = state.cards[cardId];
  if (!card) return;
  const source = { ...card, controller: ctx.playerId };
  const context: EffectContext = {
    state,
    playerId: ctx.playerId,
    sourceId: cardId,
    resolvedController: ctx.playerId,
    friendlyAnchor: ctx.playerId,
    eventCardId: cardId,
    eventSourceId: cardId,
    ...(ability.grantedBy ? { bindings: { grantingCard: ability.grantedBy } } : {}),
    ...(ability.grantedXValue === undefined ? {} : { xValue: ability.grantedXValue }),
  };
  if (ability.condition && !conditionMet(state, ability.condition, source, cardId, context)) return;
  if (
    ability.healthThreshold !== undefined &&
    state.players[ctx.playerId].health > ability.healthThreshold
  )
    return;
  const { state: _state, ...captured } = context;
  return {
    controller: ctx.playerId,
    text: ability.text,
    ability: { ...ability, effects: replayEffectChoices(ability.effects) },
    context: captured,
  };
}

function replayEffectChoices(effects: readonly AcEffect[]): AcEffect[] {
  const result: AcEffect[] = [];
  for (let index = 0; index < effects.length; index++) {
    const effect = effects[index];
    if (effect.type === "chooseTarget") {
      result.push(effect);
      continue;
    }
    if (effect.type === "optional" || effect.type === "effectGroup") {
      result.push({ ...effect, effects: replayEffectChoices(effect.effects) });
      continue;
    }
    if (effect.type === "conditional") {
      result.push({
        ...effect,
        then: replayEffectChoices(effect.then),
        ...(effect.otherwise ? { otherwise: replayEffectChoices(effect.otherwise) } : {}),
      });
      continue;
    }
    if (effect.type === "chooseOne") {
      result.push({
        ...effect,
        duringResolution: true,
        options: effect.options.map((option) => ({
          ...option,
          effects: replayEffectChoices(option.effects),
        })),
      });
      continue;
    }
    if (effect.type === "attach") {
      if (effect.weapon.type === "card" && effect.weapon.chosen) {
        const chosenHost =
          effect.host?.type === "card" && effect.host.chosen ? effect.host : undefined;
        const binding = `replay-enter-weapon-${index}`;
        result.push({
          type: "chooseTarget",
          target: effect.weapon,
          effects: chosenHost
            ? [
                { type: "bindTarget", binding },
                {
                  type: "chooseTarget",
                  target: chosenHost,
                  effects: [
                    { ...effect, weapon: { type: "bound", binding } },
                    ...effects.slice(index + 1),
                  ],
                },
              ]
            : effects.slice(index),
        });
        return result;
      }
      if (effect.host?.type === "card" && effect.host.chosen) {
        result.push({ type: "chooseTarget", target: effect.host, effects: effects.slice(index) });
        return result;
      }
    }
    if (
      "target" in effect &&
      effect.target &&
      (effect.target.type === "card" ||
        effect.target.type === "contender" ||
        effect.target.type === "contenderOrClash") &&
      effect.target.chosen
    ) {
      // Subsequent references to the declared target use the same new binding.
      result.push({ type: "chooseTarget", target: effect.target, effects: effects.slice(index) });
      return result;
    }
    result.push(effect);
  }
  return result;
}

interface QueuedTrigger {
  readonly controller: PlayerId;
  readonly text: string;
  readonly ability: Extract<AcAbility, { kind: "triggered" }>;
  readonly context: Omit<EffectContext, "state">;
}

function runQueuedTrigger(state: MatchState, trigger: QueuedTrigger): void {
  const ability = trigger.ability;
  const abilityCtx: EffectContext = { ...trigger.context, state };
  const discover = ability.trigger.event === "diminished" && !ability.observer;
  const completion: AcEffect[] = discover ? [{ type: "finishDiscoverResolution" }] : [];
  if (ability.trigger.event === "victory") completion.push({ type: "finishVictoryResolution" });
  const finish = () => executeEffects(completion, abilityCtx);
  // 603.4: an intervening condition must still hold when the trigger resolves.
  const runtimeSource =
    state.cards[abilityCtx.sourceId] ?? state.retiredTokens[abilityCtx.sourceId];
  if (ability.recheckConditionOnResolution && ability.condition && runtimeSource) {
    const source = { ...runtimeSource, controller: trigger.controller };
    if (!conditionMet(state, ability.condition, source, abilityCtx.eventCardId, abilityCtx)) return;
  }
  // Paid triggers ("you may pay U. If you do, ..."): the cost is paid
  // when the trigger resolves; an unpayable cost skips the effects.
  // Optional paid triggers ("You may engage your Contender. If you
  // do, draw one card.") defer the payment to the choice's
  // acceptance, so declining never pays.
  if (!ability.optional && ability.cost !== undefined) {
    if (!payTriggerCost(state, ability.cost, abilityCtx)) return finish();
  }
  if (ability.optional) {
    // "That Clash card's controller may …" reassigns the decision to
    // the event-source card's controller (rule 603.3); the default
    // answerer is the ability's controller.
    const eventSource =
      abilityCtx.eventSourceId !== undefined ? state.cards[abilityCtx.eventSourceId] : undefined;
    const choicePlayerId =
      ability.choicePlayer === "eventSource" && eventSource
        ? eventSource.instanceId === abilityCtx.sourceId
          ? (abilityCtx.resolvedController ?? eventSource.controller)
          : eventSource.controller
        : trigger.controller;
    if (
      ability.cost?.kind === "resources" &&
      !canPayCost(
        state,
        choicePlayerId,
        payableTriggerResources(state, ability.cost.cost, {
          ...abilityCtx,
          playerId: choicePlayerId,
        }),
      )
    )
      return finish();
    if (ability.cost?.kind === "removeCounters" && !canPayCounterCost(ability.cost, abilityCtx))
      return finish();
    if (
      ability.cost?.kind === "engage" &&
      !canPayEngageCost(ability.cost, { ...abilityCtx, playerId: choicePlayerId })
    )
      return finish();
    state.pendingChoices.push({
      id: `choice-${state.nextChoiceNumber++}`,
      kind: "option",
      playerId: choicePlayerId,
      sourceId: abilityCtx.sourceId,
      resolvedController: abilityCtx.resolvedController,
      prompt: ability.text,
      declaredTargetIds: abilityCtx.declaredTargetIds,
      // A declined "may" resolves the trigger too (603.5). Continuations
      // run after the nested payment/selection, even across a saved game.
      ...(completion.length
        ? { continuations: [{ effects: completion, context: trigger.context }] }
        : {}),
      selectedCardIds: abilityCtx.selectedCardIds,
      friendlyAnchor: abilityCtx.friendlyAnchor,
      options: [
        { id: "yes", label: "Yes" },
        { id: "no", label: "No" },
      ],
      effects: ability.effects,
      bindings: abilityCtx.bindings,
      initialAttackSnapshots: abilityCtx.initialAttackSnapshots,
      targetId: abilityCtx.targetId,
      eventCardId: abilityCtx.eventCardId,
      eventCardObjectVersion: abilityCtx.eventCardObjectVersion,
      eventSourceId: abilityCtx.eventSourceId,
      eventAmount: abilityCtx.eventAmount,
      answeredPlayInitialCost: abilityCtx.answeredPlayInitialCost,
      drawnAtPlay: abilityCtx.drawnAtPlay,
      playCostTotal: abilityCtx.playCostTotal,
      paidResourceIds: abilityCtx.paidResourceIds,
      paidResourceColors: abilityCtx.paidResourceColors,
      playedFrom: abilityCtx.playedFrom,
      answeredStandbyId: abilityCtx.answeredStandbyId,
      answeredTargets: abilityCtx.answeredTargets,
      sourceObjectVersion: abilityCtx.sourceObjectVersion,
      sourceReferenceObjectVersion: abilityCtx.sourceReferenceObjectVersion,
      sourceHostReference: abilityCtx.sourceHostReference,
      targetObjectVersions: abilityCtx.targetObjectVersions,
      targetObjectVersionsByIndex: abilityCtx.targetObjectVersionsByIndex,
      eventWeaponIds: abilityCtx.eventWeaponIds,
      hostTargetId: abilityCtx.hostTargetId,
      ...(ability.cost !== undefined ? { cost: ability.cost } : {}),
    });
    return;
  }
  executeEffects([...ability.effects, ...completion], abilityCtx);
}

/** Rule 703.18: an engaged card can exhaust; other ready effects keep the mark. */
function exhaustCard(
  state: MatchState,
  cardId: string,
  playerId: PlayerId,
  effectSourceId?: string,
): boolean {
  const card = state.cards[cardId];
  if (!card || (!isInPlayZone(card) && card.zone !== "resource") || card.exhausted) return false;
  if (card.ready && isContenderLockedOut(state, cardId)) return false;
  card.exhausted = true;
  if (card.ready) {
    card.ready = false;
    fireTriggers(
      state,
      {
        event: "becomesEngaged",
        sourceId: cardId,
        eventCardId: cardId,
        ...(effectSourceId ? { effectSourceId, effectController: playerId } : {}),
      },
      { state, playerId: card.controller, sourceId: cardId },
    );
  }
  logMove(state, {
    playerId,
    type: "effect.exhaust",
    message: `${card.faceDown ? "A card" : getDefinition(state, cardId).name} is exhausted.`,
    public: true,
  });
  if (card.controller === playerId && !state.exhaustedOwnCardThisTurn?.[playerId]) {
    (state.exhaustedOwnCardThisTurn ??= {})[playerId] = true;
    const sourceId = effectSourceId ?? cardId;
    fireTriggers(
      state,
      { event: "firstFriendlyExhaust", effectController: playerId, sourceId, eventCardId: cardId },
      { state, playerId, sourceId },
    );
  }
  return true;
}

/** A paid Ambush condition is an activation, so its one-use discounts apply. */
function ambushTriggerReductions(state: MatchState, ctx: EffectContext) {
  const source = state.cards[ctx.sourceId];
  if (!source || source.zone !== "accessory") return [];
  const definition = getDefinition(state, source.instanceId);
  if (!("keywords" in definition) || !definition.keywords?.includes("ambush")) return [];
  return state.nextReduction[ctx.playerId].filter((pending) =>
    matchesNextReduction(pending, definition, "trapActivation"),
  );
}
export function payableTriggerResources(
  state: MatchState,
  cost: AcResourceCost,
  ctx: EffectContext,
): AcResourceCost {
  // 107.3a/h: nested payments use the declaration captured by this effect.
  const declaredCost = declaredResourceCost(cost, ctx.xValue ?? 0);
  return applyNextReductions(declaredCost, ambushTriggerReductions(state, ctx));
}

/** 605.2b: optional engagement must be payable before offering the choice. */
function canPayEngageCost(
  cost: Extract<AcAbilityCost, { kind: "engage" }>,
  ctx: EffectContext,
): boolean {
  const [id] = resolveEffectTargets(ctx.state, cost.target, ctx);
  return id !== undefined && ctx.state.cards[id].ready && !isContenderLockedOut(ctx.state, id);
}

function canPayCounterCost(
  cost: Extract<AcAbilityCost, { kind: "removeCounters" }>,
  ctx: EffectContext,
): boolean {
  const [id] = resolveEffectTargets(ctx.state, cost.target, ctx);
  return (
    id !== undefined &&
    Number.isInteger(cost.amount) &&
    cost.amount >= 0 &&
    (ctx.state.cards[id].counters[cost.counter] ?? 0) >= cost.amount
  );
}

/** Pay a trigger cost before its effects; unpayable costs skip those effects (603.5). */
export function payTriggerCost(
  state: MatchState,
  cost: AcAbilityCost,
  ctx: EffectContext,
  resourcePayment?: readonly AcResourcePayment[],
): boolean {
  switch (cost.kind) {
    case "removeCounters": {
      if (!canPayCounterCost(cost, ctx)) return false;
      const [id] = resolveEffectTargets(state, cost.target, ctx);
      state.cards[id].counters[cost.counter] -= cost.amount;
      ctx.countersRemovedCount = cost.amount;
      logMove(state, {
        playerId: ctx.playerId,
        type: "ability.cost.counters",
        message: `${cost.amount} ${cost.counter} Counters removed from ${getDefinition(state, id).name} as an ability cost.`,
        public: true,
      });
      return true;
    }
    case "health": {
      const amount = evaluateAmount(cost.amount, ctx);
      if (
        !Number.isFinite(amount) ||
        amount < 0 ||
        (amount > 0 && state.players[ctx.playerId].health < amount)
      )
        return false;
      loseContenderHealth(state, ctx.playerId, amount, ctx.sourceId);
      logMove(state, {
        playerId: ctx.playerId,
        type: "ability.cost.health",
        message: `${state.players[ctx.playerId].name} pays ${amount} health.`,
        public: true,
      });
      return true;
    }
    case "sendSelf": {
      const source = state.cards[ctx.sourceId];
      if (
        !source ||
        !isInPlayZone(source) ||
        getDefinition(state, ctx.sourceId).cardType === "contender" ||
        !canSendToOblivion(state, ctx.sourceId)
      )
        return false;
      const name = getDefinition(state, ctx.sourceId).name;
      moveCardToZone(state, ctx.sourceId, "oblivion", ctx.playerId, "send");
      logMove(state, {
        playerId: ctx.playerId,
        type: "ability.cost.send",
        message: `${name} is sent to Oblivion as an ability cost.`,
        public: true,
      });
      return true;
    }
    case "exhaust": {
      const [targetId] = resolveEffectTargets(state, cost.target, ctx);
      if (cost.engageSource) {
        const engage = { kind: "engage", target: { type: "source" } } as const;
        if (
          !canPayEngageCost(engage, ctx) ||
          !targetId ||
          targetId === ctx.sourceId ||
          state.cards[targetId].exhausted ||
          state.cards[targetId].attachedTo !== ctx.sourceId
        )
          return false;
        if (!payTriggerCost(state, engage, ctx)) return false;
      }
      return (
        targetId !== undefined &&
        (!cost.engage || state.cards[targetId]?.ready === true) &&
        exhaustCard(state, targetId, ctx.playerId)
      );
    }
    case "resources": {
      const used = ambushTriggerReductions(state, ctx);
      const payable = payableTriggerResources(state, cost.cost, ctx);
      if (typeof payCostWithColors(state, ctx.playerId, payable, resourcePayment) === "string")
        return false;
      state.nextReduction[ctx.playerId] = state.nextReduction[ctx.playerId].filter(
        (pending) => !used.includes(pending),
      );
      return true;
    }
    case "engage": {
      // Same state transition as the activated-ability engage cost (rule
      // 602.1): ready → engaged, with Become-Engaged triggers firing.
      const [engageTargetId] = resolveEffectTargets(state, cost.target, ctx);
      if (!canPayEngageCost(cost, ctx)) return false;
      const target = state.cards[engageTargetId];
      target.ready = false;
      fireTriggers(
        state,
        { event: "becomesEngaged", sourceId: target.instanceId, eventCardId: target.instanceId },
        { state, playerId: ctx.playerId, sourceId: target.instanceId },
      );
      logMove(state, {
        playerId: ctx.playerId,
        type: "ability.cost",
        message: `${getDefinition(state, target.instanceId).name} engages to pay the trigger cost.`,
        public: true,
      });
      return true;
    }
    case "discardSelf": {
      // Rule 602.1c - the source card itself is discarded as the cost; it
      // moves to Oblivion and its cardDiscarded triggers fire before the
      // effects, mirroring the activated form.
      const source = state.cards[ctx.sourceId];
      if (!source) return false;
      const playerId = source.controller;
      discardOne(state, source.instanceId);
      fireDiscardBatch(state, playerId, [source.instanceId]);
      return true;
    }
  }
}

/** Rule 603 - observer-trigger descriptor filter on the event's card. */
function observerMatches(
  state: MatchState,
  observer: {
    readonly controller?: "friendly" | "opponent" | "any";
    readonly planets?: readonly string[];
    readonly zones?: readonly AcZone[];
    readonly owner?: "friendly" | "opponent";
    readonly tokenOnly?: boolean;
    readonly nonToken?: boolean;
    readonly nameIncludes?: string;
    readonly characterName?: string;
    readonly hasCounter?: string;
    readonly keywords?: readonly AcKeyword[];
    readonly affiliations?: readonly AcAffiliation[];
    readonly colors?: readonly AcColor[];
    readonly cardTypes?: readonly AcCardType[];
    readonly subtypes?: readonly string[];
    readonly excludeSubtypes?: readonly string[];
    readonly excludeKeywords?: readonly AcKeyword[];
  },
  observerCard: RuntimeCard,
  observed: RuntimeCard,
  keywordsBeforeMove?: readonly AcKeyword[],
  gainedSynthoria = false,
): boolean {
  const controller = controllerFor(observerCard.controller, observer.controller ?? "any");
  if (controller !== "any" && observed.controller !== controller) return false;
  if (observer.zones && !observer.zones.includes(observed.zone)) return false;
  if (observer.owner && observed.owner !== controllerFor(observerCard.controller, observer.owner))
    return false;
  if (observer.tokenOnly && !observed.isToken) return false;
  if (observer.nonToken && observed.isToken) return false;
  if (
    observer.planets &&
    !hasPlanet(state, observed, observer.planets) &&
    !(gainedSynthoria && observer.planets.includes("Synthoria"))
  )
    return false;
  if (!matchesCounterRequirements(observed, observer)) return false;
  if (
    observer.characterName !== undefined &&
    !matchesCharacterName(definitionForObject(state, observed), observer.characterName)
  )
    return false;
  if (observer.nameIncludes !== undefined) {
    const name = definitionForObject(state, observed).name.toLowerCase();
    if (!name.includes(observer.nameIncludes.toLowerCase())) return false;
  }
  if (observer.keywords !== undefined) {
    const keywords = keywordsBeforeMove ?? effectiveKeywords(state, observed.instanceId);
    if (!observer.keywords.every((keyword) => keywords.includes(keyword))) return false;
  }
  if (observer.affiliations !== undefined) {
    if (!hasAffiliationForEffect(state, observed, observerCard.controller, observer.affiliations))
      return false;
  }
  if (
    observer.colors !== undefined &&
    !observer.colors.some((color) => definitionForObject(state, observed).colors.includes(color))
  ) {
    return false;
  }
  if (observer.subtypes !== undefined) {
    const observedDefinition = definitionForObject(state, observed);
    if (
      (observedDefinition.cardType === "accessory" || observedDefinition.cardType === "action") &&
      !matchesSubtypes(observedDefinition, observer.subtypes)
    ) {
      return false;
    }
  }
  if (
    observer.excludeKeywords?.some((keyword) =>
      (keywordsBeforeMove ?? effectiveKeywords(state, observed.instanceId)).includes(keyword),
    )
  )
    return false;
  const observedDefinition = definitionForObject(state, observed);
  if (
    observer.excludeSubtypes &&
    (observedDefinition.cardType === "accessory" || observedDefinition.cardType === "action") &&
    matchesSubtypes(observedDefinition, observer.excludeSubtypes)
  )
    return false;
  if (
    observer.cardTypes !== undefined &&
    !observer.cardTypes.includes(definitionForObject(state, observed).cardType)
  ) {
    return false;
  }
  return true;
}

/**
 * Fire matching triggered abilities for an event (rule 603). Trigger-Enter
 * fires only on the entering card; damage events fire on the damaged card;
 * defeat/victory events fire for the event card's controller's abilities.
 *
 * Triggered abilities are enqueued in APNAP order (active player's triggers
 * first, 603.3b) into `pendingTriggers` and resolved from the top at the command
 * boundary after the current effect finishes (603.2). Per 114.1d the
 * controller resolves the trigger; it does not create a Counter-Play card
 * response window. Defeated cards wait for their own Defeat effects.
 */
export function fireTriggers(
  state: MatchState,
  event: TriggerEvent,
  ctx: EffectContext,
  options?: { readonly includeSources?: readonly string[] },
): void {
  // "The first time" belongs to the turn's history, not to a source's lifetime
  // (v8 Paul clarification). Record it even with no matching observer in play.
  if (event.event === "attached" && event.sourceId && state.nextWeaponGrants?.length) {
    const weapon = state.cards[event.sourceId];
    const def = getDefinition(state, event.sourceId);
    const host = weapon.attachedTo && state.cards[weapon.attachedTo];
    if (host && def.cardType === "accessory" && def.subtype === "weapon") {
      state.nextWeaponGrants = state.nextWeaponGrants.filter(({ playerId, sourceId, effect }) => {
        if (
          playerId !== ctx.playerId ||
          !resolveEffectTargets(state, effect.target, { state, playerId, sourceId }).includes(
            host.instanceId,
          )
        )
          return true;
        if (!keywordGainProhibited(state, host.instanceId, effect.keyword))
          host.temporaryMods.push({ keyword: effect.keyword, expires: "endOfTurn" });
        return false;
      });
    }
  }
  if (event.event === "portalActivated") state.portalActivatedThisTurn = true;
  let firstBottomThisTurn = false;
  if (event.event === "clashPutOnBottomFromPlay" && event.eventPlayerId) {
    const history = (state.clashToBottomByController ??= {});
    firstBottomThisTurn = !history[event.eventPlayerId];
    history[event.eventPlayerId] = true;
  }
  let firstClashgroundThisTurn = false;
  let firstContenderWeaponThisTurn = false;
  let firstNonRelicAccessoryThisTurn = false;
  let firstHarbingerTokenHitThisTurn = false;
  if (event.event === "dealtClashDamageToContender" && event.sourceId) {
    const dealer = state.cards[event.sourceId];
    const definition = getDefinition(state, event.sourceId);
    if (
      dealer?.isToken &&
      definition.cardType === "clash" &&
      matchesAffiliation(definition, ["harbinger"])
    ) {
      state.harbingerTokenClashHitsThisTurn ??= { "player-one": 0, "player-two": 0 };
      firstHarbingerTokenHitThisTurn =
        state.harbingerTokenClashHitsThisTurn[dealer.controller]++ === 0;
    }
  }
  if ((event.event === "cardPlayed" || event.event === "cardSet") && event.sourceId) {
    const definition = getDefinition(state, event.sourceId);
    if (
      definition.cardType === "accessory" &&
      definition.subtype !== "relic" &&
      (event.event === "cardSet" || definition.subtype !== "trap")
    ) {
      const controller = state.cards[event.sourceId].controller;
      // Older persisted matches predate this event counter.
      state.nonRelicAccessoriesPlayedOrSetThisTurn ??= { "player-one": 0, "player-two": 0 };
      firstNonRelicAccessoryThisTurn =
        state.nonRelicAccessoriesPlayedOrSetThisTurn[controller]++ === 0;
    }
  }
  if (event.event === "enterPlay" && event.sourceId) {
    const card = state.cards[event.sourceId];
    const entering = getDefinition(state, event.sourceId);
    if (
      (event.enteredByAmbush || event.fromZone === "accessory") &&
      entering.cardType === "clash" &&
      entering.keywords?.includes("ambush") &&
      card?.zone === "clash"
    ) {
      state.clashAmbushedThisTurn = (state.clashAmbushedThisTurn ?? 0) + 1;
      fireTriggers(
        state,
        {
          event: "friendlyClashAmbushed",
          sourceId: card.instanceId,
          eventCardId: card.instanceId,
          effectController: card.controller,
        },
        ctx,
      );
    }
    // 603.6, 608.2. The new object has all applicable abilities at entry.
    // Consuming a grant once per object matters for multicolored cards.
    if (card?.zone === "clash" && !card.faceDown && state.nextEntryGrants?.length) {
      state.nextEntryGrants = state.nextEntryGrants.filter(({ grant, playerId, sourceId }) => {
        if (
          !resolveEffectTargets(state, grant.target, { state, playerId, sourceId }).includes(
            card.instanceId,
          )
        )
          return true;
        for (const color of new Set(entering.colors)) {
          const ability = grant.triggers[color];
          if (ability)
            card.temporaryMods.push({
              grantedAbility: ability,
              grantedAbilityId: `entry-${state.nextStandbyNumber++}`,
              expires: "endOfTurn",
            });
        }
        return false;
      });
    }
    if (
      card &&
      !card.faceDown &&
      entering.cardType === "accessory" &&
      entering.subtype === "contender-weapon"
    ) {
      firstContenderWeaponThisTurn = !state.contenderWeaponEnteredThisTurn;
      state.contenderWeaponEnteredThisTurn = true;
    }
    if (card && entering.cardType === "clashground") {
      const history = (state.clashgroundsEnteredThisTurn ??= {});
      firstClashgroundThisTurn = !history[card.controller];
      history[card.controller] = true;
    }
    if (
      card &&
      entering.cardType === "accessory" &&
      entering.entersEngagedUnless &&
      !conditionMet(state, entering.entersEngagedUnless, card)
    )
      card.ready = false;
    for (const { source, ability } of activeStaticAbilities(state)) {
      if (card && source.instanceId === card.instanceId && ability.entersWithCounters) {
        executeEffects(
          [{ type: "addCounters", ...ability.entersWithCounters, target: { type: "self" } }],
          {
            state,
            playerId: source.controller,
            sourceId: source.instanceId,
          },
        );
      }
      const extra = ability.additionalEntryCounter;
      if (
        !extra ||
        !card ||
        !matchesCardSelector(
          state,
          extra.target,
          card,
          source.controller,
          undefined,
          source.instanceId,
        )
      )
        continue;
      executeEffects(
        [{ type: "addCounters", amount: 1, counter: extra.counter, target: { type: "selected" } }],
        {
          state,
          playerId: source.controller,
          sourceId: source.instanceId,
          selectedCardIds: [card.instanceId],
        },
      );
    }
  }
  // 603: observers referring to "that card" retain the entered object's identity.
  if (event.event === "enterPlay" && event.sourceId && !event.eventCardId)
    event = { ...event, eventCardId: event.sourceId };
  if (event.event === "endOfTurn") {
    const due = state.endOfTurnReadies ?? [];
    delete state.endOfTurnReadies;
    for (const entry of due) {
      const text = "At the end of this turn, ready that Clash card.";
      state.pendingTriggers.push({
        id: `trigger-${state.nextStandbyNumber++}`,
        controller: entry.controller,
        sourceId: entry.sourceId,
        text,
        ability: {
          kind: "triggered",
          text,
          trigger: { event: "endOfTurn", eachPlayer: true },
          effects: [{ type: "ready", target: { type: "eventCard", zones: ["clash"] } }],
        },
        context: {
          playerId: entry.controller,
          resolvedController: entry.controller,
          sourceId: entry.sourceId,
          eventCardId: entry.cardId,
          eventCardObjectVersion: entry.objectVersion,
        },
      });
    }
    const banishes = state.endOfTurnBanishes.filter(
      (entry) => entry.thisTurn || entry.controller === state.activePlayer,
    );
    state.endOfTurnBanishes = state.endOfTurnBanishes.filter(
      (entry) => !entry.thisTurn && entry.controller !== state.activePlayer,
    );
    for (const entry of banishes) {
      const text = entry.thisTurn
        ? "At the end of this turn, banish that card."
        : "At the end of your turn, banish that card.";
      state.pendingTriggers.push({
        id: `trigger-${state.nextStandbyNumber++}`,
        controller: entry.controller,
        sourceId: entry.sourceId,
        text,
        ability: {
          kind: "triggered",
          text,
          trigger: { event: "endOfTurn" },
          effects: [{ type: "banish", target: { type: "eventCard", zones: [entry.zone] } }],
        },
        context: {
          playerId: entry.controller,
          resolvedController: entry.controller,
          sourceId: entry.sourceId,
          eventCardId: entry.cardId,
          eventCardObjectVersion: entry.objectVersion,
        },
      });
    }
  }
  if (event.event === "cardDiscarded" && event.eventCardId) {
    const discarded = state.cards[event.eventCardId];
    if (discarded?.zone === "oblivion")
      state.discardedObjectsThisTurn[discarded.instanceId] = discarded.objectVersion ?? 0;
  }
  const capturedEventId = event.eventCardId ?? ctx.eventCardId;
  const capturedEventCard = capturedEventId
    ? (state.cards[capturedEventId] ?? state.retiredTokens[capturedEventId])
    : undefined;
  const capturedEventVersion =
    event.eventCardObjectVersion ??
    (capturedEventId ? (capturedEventCard?.objectVersion ?? 0) : undefined);
  if (
    (event.event === "dealtClashDamageToContender" || event.event === "contenderDamaged") &&
    event.eventCardId &&
    (event.amount ?? 0) > 0
  ) {
    const victim = state.cards[event.eventCardId];
    for (const delayed of state.delayedClashDamageTriggers) {
      if (
        delayed.turn !== state.turnNumber ||
        delayed.cardId !== event.sourceId ||
        (delayed.anyDamage
          ? event.event !== "contenderDamaged" ||
            delayed.objectVersion !== (state.cards[delayed.cardId]?.objectVersion ?? 0)
          : event.event !== "dealtClashDamageToContender" ||
            victim?.controller === delayed.controller)
      )
        continue;
      state.pendingTriggers.push({
        id: `trigger-${state.nextStandbyNumber++}`,
        controller: delayed.controller,
        sourceId: delayed.sourceId,
        text: "Resolve the delayed damage effect.",
        ability: {
          kind: "triggered",
          text: "If that card deals damage to a Contender this turn",
          trigger: {
            event: delayed.anyDamage ? "contenderDamaged" : "dealtClashDamageToContender",
          },
          effects: delayed.effects,
        },
        context: {
          playerId: delayed.controller,
          sourceId: delayed.sourceId,
          xValue: delayed.xValue,
          eventCardId: event.eventCardId,
          eventCardObjectVersion: victim?.objectVersion ?? 0,
          eventAmount: event.amount,
        },
      });
      if (delayed.anyDamage)
        state.delayedClashDamageTriggers = state.delayedClashDamageTriggers.filter(
          (entry) => entry !== delayed,
        );
    }
  }
  if (event.event === "defeated" && event.eventCardId) {
    const defeated = state.cards[event.eventCardId];
    const definition = getDefinition(state, event.eventCardId);
    if (defeated && isInPlayZone(defeated) && definition.cardType === "clash") {
      for (const delayed of state.delayedDefeatTriggers) {
        if (
          delayed.turn !== state.turnNumber ||
          delayed.cardId !== defeated.instanceId ||
          delayed.objectVersion !== (defeated.objectVersion ?? 0)
        )
          continue;
        const text = delayed.thisClashOnly
          ? "If that card is defeated this clash"
          : "If that card is defeated this turn";
        state.pendingTriggers.push({
          id: `trigger-${state.nextStandbyNumber++}`,
          controller: delayed.controller,
          sourceId: delayed.sourceId,
          text,
          ability: {
            kind: "triggered",
            text,
            trigger: { event: "defeated" },
            effects: delayed.effects,
          },
          context: {
            playerId: delayed.controller,
            resolvedController: delayed.controller,
            sourceId: delayed.sourceId,
            xValue: delayed.xValue,
            eventCardId: defeated.instanceId,
            eventCardObjectVersion: defeated.objectVersion ?? 0,
          },
        });
      }
      if (defeated.isToken && definition.cardType === "clash")
        (state.defeatedOrSentClashTokensThisTurn ??= []).push(definition.name);
      state.defeatedThisTurn.push(affiliationsOf(definition));
      state.defeatedCountersThisTurn.push({ ...defeated.counters });
    }
  }
  // Rule 504.2a.1 distinguishes the printed Trigger - Attack from observers
  // of attack declaration. Only printed and granted attack triggers are negated.
  const negateAttackTriggers =
    event.event === "attackDeclared" &&
    activeStaticAbilities(state).some((view) => view.ability.negateAttackTriggers);
  const extraSources = options?.includeSources;
  const sources = Object.values(state.cards)
    .map((card) =>
      event.cardBeforeMove?.instanceId === card.instanceId ? event.cardBeforeMove : card,
    )
    .filter(
      (card) =>
        isInPlayZone(card) ||
        (card.zone === "standby" && event.event !== "cardPlayed") ||
        // 101.1, 504.2a.1. Only a printed hand condition can listen from this hidden zone.
        (card.zone === "hand" &&
          event.event === "attackDeclared" &&
          card.controller === state.cards[event.sourceId ?? ""]?.controller &&
          abilitiesOf(getDefinition(state, card.instanceId)).some(
            (ability) =>
              ability.kind === "triggered" &&
              ability.trigger.event === "attackDeclared" &&
              conditionSpecifiesZone(ability.condition, "hand"),
          )) ||
        // Set face-down Traps/Ambush cards watch for their own windows.
        (card.zone === "accessory" && card.faceDown) ||
        (card.zone === "oblivion" &&
          event.event === "putIntoOblivion" &&
          card.instanceId === event.eventCardId &&
          (state.definitions[card.definitionId].cardType === "action" ||
            abilitiesOf(state.definitions[card.definitionId]).some(
              (ability) =>
                ability.kind === "triggered" &&
                ability.trigger.event === "putIntoOblivion" &&
                conditionSpecifiesZone(ability.condition, "oblivion"),
            ))) ||
        // "At the start of your turn, if this card is in your Oblivion" —
        // turn-start triggers also watch Oblivion.
        (event.event === "startOfTurn" && card.zone === "oblivion") ||
        (event.event === "discoverResolved" &&
          card.zone === "oblivion" &&
          abilitiesOf(state.definitions[card.definitionId]).some(
            (ability) =>
              ability.kind === "triggered" &&
              ability.trigger.event === "discoverResolved" &&
              conditionSpecifiesZone(ability.condition, "oblivion"),
          )) ||
        // 601.1g (TP1-032) includes copies discarded as part of this play.
        (event.event === "cardPlayed" &&
          event.firstActionThisTurn &&
          card.zone === "oblivion" &&
          abilitiesOf(state.definitions[card.definitionId]).some(
            (ability) =>
              ability.kind === "triggered" &&
              ability.trigger.event === "cardPlayed" &&
              conditionSpecifiesZone(ability.condition, "oblivion"),
          )) ||
        (extraSources !== undefined && extraSources.includes(card.instanceId)),
    );
  const queued: QueuedTrigger[] = [];
  // 704.2c/603.3: Awe Factor triggers on every entry, after the current effect finishes.
  if (event.event === "enterPlay" && event.sourceId) {
    const entered = state.cards[event.sourceId];
    const awe = keywordValue(state, event.sourceId, "awe-factor");
    if (entered && awe > 0) {
      const text = `${getDefinition(state, event.sourceId).name}: Awe Factor ${awe}`;
      if (event.negateEnterEffects)
        logMove(state, {
          type: "effect.negateEnter",
          public: true,
          message: `${getDefinition(state, event.sourceId).name}'s Awe Factor Enter effect is negated.`,
        });
      else
        queued.push({
          controller: entered.controller,
          text,
          ability: {
            kind: "triggered",
            text,
            trigger: { event: "enterPlay" },
            effects: [
              {
                type: "modifyStats",
                target: {
                  type: "card",
                  controller: "opponent",
                  cardTypes: ["clash"],
                  zones: ["clash"],
                },
                attack: -awe,
                defense: 0,
                duration: "endOfTurn",
              },
            ],
          },
          context: {
            playerId: entered.controller,
            resolvedController: entered.controller,
            sourceId: entered.instanceId,
          },
        });
    }
  }

  // 704.37c-d. Queue the highest Siege instance once per successful hit.
  if (event.event === "dealtClashDamageToContender" && event.sourceId && (event.amount ?? 0) > 0) {
    const dealer = state.cards[event.sourceId];
    const amount = dealer && keywordValue(state, dealer.instanceId, "siege");
    if (dealer && amount > 0) {
      const text = `Siege ${amount}`;
      queued.push({
        controller: dealer.controller,
        text,
        context: {
          playerId: dealer.controller,
          sourceId: dealer.instanceId,
          eventCardId: event.eventCardId,
        },
        ability: {
          kind: "triggered",
          text,
          trigger: { event: "dealtClashDamageToContender" },
          effects: [{ type: "diminish", amount, controller: "opponent" }],
        },
      });
    }
  }

  if (event.event === "dealtClashDamage" && event.sourceId) {
    const dealer = state.cards[event.sourceId];
    if (dealer && effectiveKeywords(state, dealer.instanceId).includes("restore")) {
      const amount = keywordValue(state, dealer.instanceId, "restore");
      if (amount > 0) {
        const { state: _state, ...context } = ctx;
        queued.push({
          controller: dealer.controller,
          text: `Restore ${amount}`,
          context: { ...context, playerId: dealer.controller, sourceId: dealer.instanceId },
          ability: {
            kind: "triggered",
            text: `Restore ${amount}`,
            trigger: { event: "dealtClashDamage" },
            effects: [
              {
                type: "optional",
                prompt: `Restore ${amount}?`,
                effects: [{ type: "restore", amount }],
              },
            ],
          },
        });
      }
    }
  }
  for (const source of sources) {
    const definition = getDefinition(state, source.instanceId);
    // "Loses all effects and abilities": suppressed cards trigger nothing.
    const suppressed =
      event.cardBeforeMove?.instanceId === source.instanceId
        ? event.suppressedBeforeMove
        : isSuppressed(state, source.instanceId);
    // Printed abilities first, then abilities granted by active statics
    // ("Attached Clash card gets, \"Trigger - …\""); granted keys are
    // namespaced so their once-per-turn gates don't collide with printed ones.
    const candidates: ReadonlyArray<{ ability: AcAbility; key: string }> = [
      ...(suppressed ? [] : abilitiesOf(definition)).map((ability, abilityIndex) => ({
        ability,
        key: `${abilityIndex}`,
      })),
      ...(event.cardBeforeMove?.instanceId === source.instanceId
        ? (event.grantedAbilitiesBeforeMove ?? [])
        : grantedTriggerAbilities(state, source.instanceId)
      ).map((ability, grantedIndex) => ({
        ability,
        key: `granted-${grantedIndex}`,
      })),
    ];
    for (const { ability, key } of candidates) {
      if (ability.kind !== "triggered") continue;
      if (ability.trigger.event !== event.event) continue;
      if (negateAttackTriggers && !ability.observer) continue;
      if (
        "firstClashgroundPlayThisTurn" in ability.trigger &&
        (event.cardType !== "clashground" ||
          state.cardsPlayedThisTurn[ctx.playerId].clashground !== 1)
      )
        continue;
      if (
        "firstOpponentThisTurn" in ability.trigger &&
        (!firstBottomThisTurn || event.eventPlayerId === source.controller)
      )
        continue;
      if ("replacedOpposingClashground" in ability.trigger && !event.replacedOpposingClashground)
        continue;
      if (event.event === "targetedByFriendlyAction" && event.eventCardId !== source.instanceId)
        continue;
      if (event.event === "targetedByOpponent") {
        const target = event.eventCardId && state.cards[event.eventCardId];
        if (
          !target ||
          target.controller !== source.controller ||
          event.effectController === source.controller
        )
          continue;
      }
      if (
        (event.event === "gaveControl" ||
          event.event === "grafted" ||
          event.event === "voidTriggered" ||
          event.event === "wrathResolved" ||
          event.event === "ambushResolved" ||
          event.event === "firstAccessoryPrevention" ||
          event.event === "returnedClashToHand" ||
          event.event === "firstOpposingBounty" ||
          event.event === "firstFriendlyExhaust" ||
          event.event === "friendlyClashAmbushed" ||
          event.event === "opposingClashMarked" ||
          event.event === "firstOwnClashSent" ||
          event.event === "firstWrathResolved") &&
        event.effectController !== source.controller
      )
        continue;
      if (
        source.zone === "hand" &&
        event.event === "attackDeclared" &&
        !conditionSpecifiesZone(ability.condition, "hand")
      )
        continue;
      if (
        (event.event === "hostDealtDamageDuringClash" ||
          event.event === "hostBeforeClashDamage" ||
          event.event === "hostReadied") &&
        (!source.attachedTo || source.attachedTo !== event.sourceId)
      )
        continue;
      if (
        event.event === "attackDeclared" &&
        !ability.observer &&
        source.instanceId !== event.sourceId &&
        source.attachedTo !== event.sourceId &&
        state.cards[event.sourceId ?? ""]?.attachedTo !== source.instanceId
      )
        continue;
      if (
        event.event === "becomesEngaged" &&
        !ability.observer &&
        source.instanceId !== event.eventCardId
      )
        continue;
      if (event.event === "becomesEngaged") {
        if (
          "fromAnotherCard" in ability.trigger &&
          ability.trigger.fromAnotherCard &&
          (event.effectSourceId === undefined || event.effectSourceId === source.instanceId)
        )
          continue;
        if (
          "byControlledEffect" in ability.trigger &&
          ability.trigger.byControlledEffect &&
          event.effectController !== source.controller
        )
          continue;
        const observed = event.eventCardId ? state.cards[event.eventCardId] : undefined;
        if (
          ability.observer &&
          (!observed || !observerMatches(state, ability.observer, source, observed))
        )
          continue;
      }
      if (
        event.event === "returnedFromOblivion" &&
        !ability.observer &&
        source.instanceId !== event.sourceId
      )
        continue;
      if (event.event === "attackDeclared" && ability.observer) {
        const attacker = event.sourceId ? state.cards[event.sourceId] : undefined;
        if (!attacker || !observerMatches(state, ability.observer, source, attacker)) continue;
      }
      if (
        ability.observer?.excludeSelf &&
        source.instanceId === (event.eventCardId ?? event.sourceId)
      )
        continue;
      if (event.event === "banished" && !ability.observer && source.instanceId !== event.sourceId)
        continue;
      if (event.event === "cardPlayed" && "cardType" in ability.trigger) {
        if (ability.trigger.cardType !== undefined && ability.trigger.cardType !== event.cardType)
          continue;
      }
      if (event.event === "cardPlayed" && ability.trigger.event === "cardPlayed") {
        if ("firstNonClashThisTurn" in ability.trigger && !event.firstNonClashThisTurn) continue;
        if (source.zone === "oblivion" && !conditionSpecifiesZone(ability.condition, "oblivion"))
          continue;
        if (
          "firstActionThisTurn" in ability.trigger &&
          ability.trigger.firstActionThisTurn &&
          !event.firstActionThisTurn
        )
          continue;
        const played = event.sourceId ? getDefinition(state, event.sourceId) : undefined;
        if (
          "subtype" in ability.trigger &&
          ability.trigger.subtype &&
          (played?.cardType !== "action" || played.subtype !== ability.trigger.subtype)
        )
          continue;
        if (
          "firstBasicActionThisTurn" in ability.trigger &&
          ability.trigger.firstBasicActionThisTurn &&
          !event.firstBasicActionThisTurn
        )
          continue;
        if (
          "duringPrimaryPhase" in ability.trigger &&
          ability.trigger.duringPrimaryPhase &&
          (event.declaredPhase !== "primary" || ctx.playerId !== state.activePlayer)
        )
          continue;
      }
      if (
        "firstNonRelicAccessoryThisTurn" in ability.trigger &&
        ability.trigger.firstNonRelicAccessoryThisTurn &&
        !firstNonRelicAccessoryThisTurn
      )
        continue;
      if (
        "firstHarbingerTokenHitThisTurn" in ability.trigger &&
        ability.trigger.firstHarbingerTokenHitThisTurn &&
        !firstHarbingerTokenHitThisTurn
      )
        continue;
      if (event.event === "enterPlay") {
        if (
          "firstContenderWeaponOnOwnTurn" in ability.trigger &&
          (!firstContenderWeaponThisTurn || source.controller !== state.activePlayer)
        )
          continue;
        if ("firstClashgroundThisTurn" in ability.trigger && !firstClashgroundThisTurn) continue;
        if (!ability.observer && source.instanceId !== event.sourceId) continue;
        const entered = event.sourceId ? state.cards[event.sourceId] : undefined;
        if (
          ability.observer &&
          (!entered || !observerMatches(state, ability.observer, source, entered))
        )
          continue;
        if ("fromZone" in ability.trigger && ability.trigger.fromZone !== event.fromZone) continue;
        // CR 601.1, AC3-001. Standby is not the origin of a card played from hand.
        if ("fromOutsideHand" in ability.trigger && event.fromZone === "hand") continue;
      }
      if (
        event.event === "putIntoOblivion" &&
        "fromOutsidePlay" in ability.trigger &&
        ["contender", "clash", "clashground", "accessory", "resource"].includes(
          event.fromZone ?? "",
        )
      )
        continue;
      if (event.event === "contenderFlipped") {
        const flipped = state.cards[event.sourceId ?? ""];
        if (
          ability.observer
            ? !flipped || !observerMatches(state, ability.observer, source, flipped)
            : source.instanceId !== event.sourceId
        )
          continue;
      }
      if (
        event.event === "leavesPlay" &&
        !ability.observer &&
        source.instanceId !== event.eventCardId
      )
        continue;
      // "At the start of your turn" belongs to the player whose turn is
      // starting; "each player's turn" opt-outs fire on both.
      if (event.event === "startOfTurn") {
        // Only abilities explicitly active in Oblivion can trigger there.
        if (source.zone === "oblivion" && !conditionSpecifiesZone(ability.condition, "oblivion"))
          continue;
        const eachPlayer =
          ability.trigger.event === "startOfTurn" &&
          "eachPlayer" in ability.trigger &&
          ability.trigger.eachPlayer === true;
        const opponentTurn = "opponentTurn" in ability.trigger && ability.trigger.opponentTurn;
        if (
          opponentTurn
            ? source.controller === state.activePlayer
            : !eachPlayer && source.controller !== state.activePlayer
        )
          continue;
      }
      if (event.event === "startOfDrawStep" && source.controller !== state.activePlayer) continue;
      if (event.event === "endOfTurn") {
        // "At the end of your turn" belongs to the player whose turn is
        // ending; explicit each-player triggers fire on both turns.
        const eachPlayer =
          ability.trigger.event === "endOfTurn" &&
          "eachPlayer" in ability.trigger &&
          ability.trigger.eachPlayer === true;
        const opponentTurn = "opponentTurn" in ability.trigger && ability.trigger.opponentTurn;
        if (
          opponentTurn
            ? source.controller === state.activePlayer
            : !eachPlayer && source.controller !== state.activePlayer
        )
          continue;
      }
      if (
        event.event === "detached" &&
        (source.instanceId !== event.sourceId || source.controller !== event.effectController)
      )
        continue;
      if (event.event === "attached") {
        // Weapon-side triggers match their own attachment ("Trigger - Attach"
        // on the Weapon); host-side triggers match the card the Weapon
        // attached to ("Trigger - Attach" on the Clash card, rule 603.2).
        const attached = event.sourceId !== undefined ? state.cards[event.sourceId] : undefined;
        const hostSide = attached !== undefined && attached.attachedTo === source.instanceId;
        if (ability.observer) {
          if (!attached || !observerMatches(state, ability.observer, source, attached)) continue;
          if (
            ability.observer.attachedToFriendly &&
            (!attached.attachedTo ||
              state.cards[attached.attachedTo]?.controller !== source.controller)
          )
            continue;
          if (ability.observer.attachedToOpposingClash) {
            const host = attached.attachedTo && state.cards[attached.attachedTo];
            if (
              !host ||
              (event.effectController ?? attached.controller) !== source.controller ||
              host.controller === source.controller ||
              getDefinition(state, host.instanceId).cardType !== "clash"
            )
              continue;
          }
          if (ability.observer.attachedHostAffiliations) {
            const host = attached.attachedTo && state.cards[attached.attachedTo];
            if (
              !host ||
              getDefinition(state, host.instanceId).cardType !== "clash" ||
              !hasAffiliationForEffect(
                state,
                host,
                source.controller,
                ability.observer.attachedHostAffiliations,
              )
            )
              continue;
          }
        } else if (source.instanceId !== event.sourceId && !hostSide) continue;
      }
      // A discarded card can trigger from Oblivion for its own discard.
      // Keep that object's identity separate from the effect that caused it.
      if (
        event.event === "cardDiscarded" &&
        !ability.observer &&
        source.instanceId !== event.eventCardId
      )
        continue;
      if ("fromCardType" in ability.trigger) {
        if (
          !event.effectSourceId ||
          getDefinition(state, event.effectSourceId).cardType !== ability.trigger.fromCardType
        )
          continue;
      }
      // Observer triggers on play/discard events watch the event's card.
      if (
        (event.event === "putIntoOblivion" ||
          event.event === "cardPlayed" ||
          event.event === "cardSet" ||
          event.event === "trapActivated" ||
          event.event === "ambushResolved" ||
          event.event === "trapResolved" ||
          event.event === "cardDrawn" ||
          event.event === "returnedFromOblivion" ||
          event.event === "sentToOblivion" ||
          event.event === "leavesPlay" ||
          event.event === "banished" ||
          event.event === "cardDiscarded") &&
        ability.observer
      ) {
        const observed =
          event.observedBeforeMove ??
          event.cardBeforeMove ??
          (event.event !== "cardDiscarded"
            ? event.sourceId !== undefined
              ? state.cards[event.sourceId]
              : undefined
            : event.eventCardId !== undefined
              ? state.cards[event.eventCardId]
              : undefined);
        if (
          !observed ||
          !observerMatches(
            state,
            ability.observer,
            source,
            observed,
            event.keywordsBeforeMove,
            event.gainedSynthoriaBeforeMove,
          )
        )
          continue;
      }
      if (
        (event.event === "dealtClashDamage" || event.event === "dealtNonClashDamage") &&
        source.instanceId !== event.eventCardId
      ) {
        // Observer triggers may watch damage land on other cards.
        if (!ability.observer) continue;
        const eventCard =
          event.eventCardId !== undefined ? state.cards[event.eventCardId] : undefined;
        if (!eventCard || !observerMatches(state, ability.observer, source, eventCard)) continue;
      }
      // "When this card deals clash damage to a Contender" belongs to the
      // dealing card; observers may watch it (set ambushers pay to enter).
      if (
        event.event === "dealtClashDamageToContender" ||
        event.event === "dealtDamageToContender"
      ) {
        const dealer = event.sourceId !== undefined ? state.cards[event.sourceId] : undefined;
        if (ability.observer) {
          if (!dealer || !observerMatches(state, ability.observer, source, dealer)) continue;
        } else if (
          source.instanceId !== event.sourceId &&
          source.attachedTo !== event.sourceId &&
          dealer?.attachedTo !== source.instanceId
        ) {
          continue;
        }
      }
      // "Whenever non-clash damage is dealt to this Contender" belongs to the
      // damaged Contender; observers may watch any Contender take damage.
      if (event.event === "contenderDamaged") {
        if ("combatKind" in ability.trigger && ability.trigger.combatKind !== event.combatKind) {
          continue;
        }
        const damaged =
          event.eventCardId !== undefined ? state.cards[event.eventCardId] : undefined;
        if (ability.observer) {
          if (!damaged || !observerMatches(state, ability.observer, source, damaged)) continue;
        } else if (source.instanceId !== event.eventCardId) {
          continue;
        }
      }
      if (event.event === "revealedForWrath" && source.instanceId !== event.sourceId) continue;
      if (event.event === "portalActivated") {
        if (ability.observer?.controller === "friendly" && source.controller !== ctx.playerId)
          continue;
        if (ability.observer?.controller === "opponent" && source.controller === ctx.playerId)
          continue;
      }
      if (event.event === "discoverResolved") {
        if (source.zone === "oblivion" && !conditionSpecifiesZone(ability.condition, "oblivion"))
          continue;
        if (
          "firstThisTurn" in ability.trigger &&
          ability.trigger.firstThisTurn &&
          !event.firstDiscoverThisTurn
        )
          continue;
        if (ability.observer?.controller === "friendly" && source.controller !== ctx.playerId)
          continue;
        if (ability.observer?.controller === "opponent" && source.controller === ctx.playerId)
          continue;
      }
      if (event.event === "toxicCountersPlaced" && ability.observer) {
        const recipient = event.eventCardId ? state.cards[event.eventCardId] : undefined;
        if (!recipient || !observerMatches(state, ability.observer, source, recipient)) continue;
      }
      if (event.event === "diminished") {
        if (
          "firstInBatch" in ability.trigger &&
          ability.trigger.firstInBatch &&
          !event.diminishedBatch
        )
          continue;
        if (
          "firstCategoryThisTurn" in ability.trigger &&
          ability.trigger.firstCategoryThisTurn !== event.firstDiminishedCategoryThisTurn
        )
          continue;
        if (
          "firstOfTypeInBatch" in ability.trigger &&
          ability.trigger.firstOfTypeInBatch &&
          !event.firstOfTypeInBatch
        )
          continue;
        // Discover is a trigger on the diminished card itself. It is
        // distinct from a trigger watching other cards leave a deck.
        const observed =
          event.eventCardId !== undefined ? state.cards[event.eventCardId] : undefined;
        if (ability.observer) {
          if (!observed || !observerMatches(state, ability.observer, source, observed)) continue;
        } else if (source.instanceId !== event.eventCardId) {
          continue;
        }
      }
      if (
        event.event === "contenderGainedHealth" ||
        event.event === "contenderWouldGainHealth" ||
        event.event === "contenderLostHealth"
      ) {
        if (
          event.event === "contenderGainedHealth" &&
          "firstThisTurn" in ability.trigger &&
          !event.firstHealthGainThisTurn
        )
          continue;
        const recipient = event.eventCardId ? state.cards[event.eventCardId] : undefined;
        if (!recipient) continue;
        if (ability.observer) {
          if (!observerMatches(state, ability.observer, source, recipient)) continue;
        } else if (recipient.controller !== source.controller) continue;
      }
      if (
        event.event === "sentToOblivion" &&
        !ability.observer &&
        source.instanceId !== event.eventCardId
      )
        continue;
      if (event.event === "defeated" && event.eventCardId) {
        const eventCard = state.cards[event.eventCardId];
        if ("firstNonClashDefeatInBatch" in ability.trigger && !event.firstNonClashDefeatInBatch)
          continue;
        if (ability.observer) {
          // Observer triggers watch defeats happen to other cards.
          if (!eventCard || !observerMatches(state, ability.observer, source, eventCard)) {
            continue;
          }
        } else if (eventCard?.instanceId !== source.instanceId) {
          // Own-loss triggers (e.g. "Whenever one of your Clash cards is
          // defeated") fire for the defeated card's controller only.
          continue;
        }
      }
      if (event.event === "victory") {
        const dealer = event.sourceId !== undefined ? state.cards[event.sourceId] : undefined;
        if (ability.observer) {
          // "When a Clash token you control defeats a Clash card".
          if (!dealer || !observerMatches(state, ability.observer, source, dealer)) continue;
        } else if (source.instanceId !== event.sourceId) {
          // Trigger - Victory belongs to the card that did the defeating.
          continue;
        }
      }
      if (
        ability.healthThreshold !== undefined &&
        state.players[source.controller].health > ability.healthThreshold
      ) {
        continue;
      }
      const attachmentHost =
        event.event === "attached" && ability.observer?.attachedHostAffiliations && event.sourceId
          ? state.cards[event.sourceId]?.attachedTo
          : undefined;
      const abilityCtx: EffectContext = {
        ...ctx,
        ...("firstInBatch" in ability.trigger &&
        ability.trigger.firstInBatch &&
        event.diminishedBatch
          ? {
              selectedCardIds: Object.keys(event.diminishedBatch),
              targetObjectVersions: event.diminishedBatch,
            }
          : {}),
        ...(ability.grantedXValue !== undefined ? { xValue: ability.grantedXValue } : {}),
        ...(ability.grantedBy
          ? { bindings: { ...ctx.bindings, grantingCard: ability.grantedBy } }
          : {}),
        sourceHostReference: source.attachedTo
          ? {
              id: source.attachedTo,
              objectVersion: state.cards[source.attachedTo]?.objectVersion ?? 0,
            }
          : undefined,
        initialAttackSnapshots: {
          ...ctx.initialAttackSnapshots,
          [source.instanceId]:
            event.cardBeforeMove?.instanceId === source.instanceId
              ? (event.initialAttackBeforeMove ?? initialAttack(state, source.instanceId))
              : initialAttack(state, source.instanceId),
          ...(event.eventCardId
            ? {
                [event.eventCardId]:
                  event.initialAttackBeforeMove ?? initialAttack(state, event.eventCardId),
              }
            : {}),
        },
        // 603.3a: control of an already triggered effect does not change with its source.
        resolvedController: source.controller,
        // The event's timing does not change control of its effect (603.3a).
        // Printed decisions by another player use an explicit playerChoice.
        playerId: source.controller,
        sourceId: source.instanceId,
        friendlyAnchor:
          event.cardBeforeMove?.instanceId === source.instanceId
            ? source.controller
            : ctx.resolvedController
              ? undefined
              : ctx.friendlyAnchor,
        eventCardId: attachmentHost ?? event.eventCardId ?? ctx.eventCardId,
        eventCardObjectVersion: attachmentHost
          ? (state.cards[attachmentHost].objectVersion ?? 0)
          : capturedEventVersion,
        eventSourceId: event.sourceId ?? ctx.eventSourceId,
        eventPlayerId: event.eventPlayerId ?? ctx.eventPlayerId,
        eventAmount: "amount" in event ? event.amount : ctx.eventAmount,
        eventWeaponIds: event.eventWeaponIds ?? ctx.eventWeaponIds,
        // Rule 113.6 - a trigger of this card resolves its chosen selectors
        // against the target its controller declared when playing the card.
        targetId: ctx.targetId ?? source.boundTargetId,
        hostTargetId: ctx.hostTargetId ?? source.boundHostTargetId,
      };
      if (
        ability.condition &&
        !conditionMet(state, ability.condition, source, event.eventCardId, abilityCtx)
      ) {
        continue;
      }
      if (ability.oncePerTurn || (ability.trigger.event === "attached" && !ability.observer)) {
        const owner =
          ability.oncePerGrantingCard && ability.grantedBy
            ? state.cards[ability.grantedBy]
            : source;
        let onceKey = oncePerTurnObjectKey(owner ?? source, ability.oncePerTurnKey ?? key);
        if (state.oncePerTurnUsed[onceKey]) {
          if (
            !ability.secondTriggerWhen ||
            !conditionMet(state, ability.secondTriggerWhen, source, event.eventCardId, abilityCtx)
          )
            continue;
          onceKey += ":second";
          if (state.oncePerTurnUsed[onceKey]) continue;
        }
        state.oncePerTurnUsed[onceKey] = true;
      }
      const { state: _state, ...context } = abilityCtx;
      const controller =
        event.event === "banished" && !ability.observer ? source.owner : source.controller;
      // 113.6a, 603.3. Fix a variable target count while the defeated
      // source still has its abilities. Declare the actual objects on Standby.
      const triggered = ability.effects.some(
        (e) => e.type === "sendToOblivion" && e.upToKeywordCount,
      )
        ? {
            ...ability,
            effects: ability.effects.flatMap((e): readonly AcEffect[] => {
              if (
                e.type !== "sendToOblivion" ||
                !e.upToKeywordCount ||
                e.target.type !== "declared"
              )
                return [e];
              const target = e.target;
              const size = effectiveKeywords(state, source.instanceId).length;
              return !size
                ? []
                : [
                    {
                      ...e,
                      additionalTargets: Array.from({ length: size - 1 }, (_, i) => ({
                        ...target,
                        index: target.index + i + 1,
                      })),
                    },
                  ];
            }),
          }
        : ability;
      queued.push({
        controller,
        text: ability.text,
        ability: triggered,
        context:
          controller === source.controller
            ? context
            : {
                ...context,
                playerId: controller,
                resolvedController: controller,
                friendlyAnchor: controller,
              },
      });
    }
  }

  // APNAP (101.4, 603.3b): the active player's triggers first.
  const ordered = [
    ...queued.filter((trigger) => trigger.controller === state.activePlayer),
    ...queued.filter((trigger) => trigger.controller !== state.activePlayer),
  ];
  for (const trigger of ordered) {
    if (event.event === "enterPlay" && event.negateEnterEffects) {
      logMove(state, {
        type: "effect.negateEnter",
        message: `The Enter effect is negated: ${trigger.text}`,
        public: true,
      });
      continue;
    }
    // Simultaneous departures queue before moving the batch; the event
    // already identifies the first destination object (603.6c).
    const sourceVersion =
      event.cardBeforeMove?.instanceId === trigger.context.sourceId
        ? capturedEventVersion
        : ((state.cards[trigger.context.sourceId] ?? state.retiredTokens[trigger.context.sourceId])
            ?.objectVersion ?? 0);
    if (trigger.ability.trigger.event === "victory") {
      const counts = (state.victoryTriggersThisTurn ??= {});
      counts[trigger.controller] = (counts[trigger.controller] ?? 0) + 1;
    }
    const attached = state.cards[trigger.context.sourceId];
    const mayCopy =
      attached?.attachedTo &&
      state.cards[attached.attachedTo]?.controller === opponentOf(trigger.controller) &&
      activeStaticAbilities(state).some(
        (view) =>
          view.source.controller === trigger.controller &&
          view.ability.copyAttachedTrigger &&
          getDefinition(state, attached.instanceId).name.includes(
            view.ability.copyAttachedTrigger.nameIncludes,
          ),
      );
    state.pendingTriggers.push({
      ...(mayCopy ? { mayCopy: true } : {}),
      id: `trigger-${state.nextStandbyNumber++}`,
      controller: trigger.controller,
      sourceId: trigger.context.sourceId,
      targetId: trigger.context.targetId,
      text: trigger.text,
      ability: trigger.ability,
      context: {
        ...trigger.context,
        // A trigger declares its own targets; the enclosing card's bindings
        // are not declarations for this new Standby object (113.1c).
        targetId: undefined,
        hostTargetId: undefined,
        declaredTargetIds: undefined,
        // The diminished batch is a selection of objects, independent of declared targets.
        targetObjectVersions:
          "firstInBatch" in trigger.ability.trigger
            ? trigger.context.targetObjectVersions
            : undefined,
        targetObjectVersionsByIndex: undefined,
        sourceObjectVersion: sourceVersion,
        sourceReferenceObjectVersion: sourceVersion,
      },
    });
  }
}

/**
 * Place new trigger batches APNAP and resolve from the top at the command boundary. Each trigger
 * may enqueue more (cascades) and may kill cards, so state-based actions are
 * re-checked between triggers.
 */
export function drainPendingTriggers(state: MatchState): void {
  let guard = 0;
  while (
    (state.pendingBanished.length > 0 ||
      state.pendingTriggers.length > 0 ||
      state.pendingDefeats.length > 0) &&
    state.phase.name !== "complete" &&
    state.pendingChoices.length === 0
  ) {
    if ((guard += 1) > 200) throw new Error("Triggered ability cascade exceeded 200 steps");
    if (state.pendingBanished.length > 0) {
      const owner = state.pendingBanished.some(
        (id) => (state.cards[id] ?? state.retiredTokens[id])?.owner === state.activePlayer,
      )
        ? state.activePlayer
        : opponentOf(state.activePlayer);
      const batch = state.pendingBanished.filter(
        (id) => (state.cards[id] ?? state.retiredTokens[id])?.owner === owner,
      );
      state.pendingBanished = state.pendingBanished.filter(
        (id) => (state.cards[id] ?? state.retiredTokens[id])?.owner !== owner,
      );
      const voidCards = batch.filter((cardId) =>
        abilitiesOf(getDefinition(state, cardId)).some(
          (ability) => ability.kind === "triggered" && ability.trigger.event === "banished",
        ),
      );
      for (const cardId of batch.filter((id) => !voidCards.includes(id))) {
        const card = state.cards[cardId] ?? state.retiredTokens[cardId];
        const snapshot = state.pendingBanishedSnapshots[cardId];
        if (card)
          fireTriggers(
            state,
            {
              event: "banished",
              sourceId: cardId,
              eventCardId: cardId,
              cardBeforeMove: snapshot?.card ?? card,
              keywordsBeforeMove: snapshot?.keywords,
            },
            { state, playerId: owner, sourceId: cardId },
          );
        delete state.pendingBanishedSnapshots[cardId];
      }
      if (voidCards.length)
        executeEffects([{ type: "orderVoidTriggers", cardIds: voidCards }], {
          state,
          playerId: owner,
          sourceId: voidCards[0],
        });
    } else if (state.pendingTriggers.length > 0) {
      // 603.3b puts each new batch into Standby APNAP; 409.5 resolves
      // its top first. Cascades go above already placed, unresolved effects.
      const batch = state.pendingTriggers.slice(state.placedTriggerCount);
      if (batch.length) {
        continueTriggerOrdering(state, { batch, orderedIds: [] });
        if (state.pendingChoices.length) return;
      }
      declareTriggerTargets(state);
      if (state.pendingChoices.length) return;
      if (state.pendingTriggers.length > state.placedTriggerCount) continue;
      const trigger = state.pendingTriggers.pop();
      if (trigger) state.placedTriggerCount -= 1;
      if (trigger) runQueuedTrigger(state, trigger);
    } else {
      for (const defeat of state.pendingDefeats) finishDefeat(state, defeat.cardId);
    }
    checkStateBasedActions(state);
    finishReadyDefeats(state);
  }
}

/**
 * Mark the whole batch before collecting triggers (605.2e, 706.5, Defeat glossary).
 * Defeat is neither damage nor a send effect (703.6c). Every defeated observer
 * remains in play while all events are collected; its own Defeat effects resolve
 * before it leaves. Undisputed prevents defeat during a Clash on its turn.
 */
function queueDefeats(
  state: MatchState,
  cardIds: readonly string[],
  destination: "oblivion" | "banished" = "oblivion",
  nonClashControllers?: Set<PlayerId>,
): string[] {
  const eligible = [...new Set(cardIds)].filter((cardId) => {
    const card = state.cards[cardId];
    return (
      card &&
      card.zone === "clash" &&
      !card.faceDown &&
      getDefinition(state, cardId).cardType === "clash" &&
      !state.pendingDefeats.some((defeat) => defeat.cardId === cardId) &&
      !(
        effectiveKeywords(state, cardId).includes("undisputed") &&
        card.controller === state.activePlayer &&
        state.clash !== null
      )
    );
  });
  if (state.clash)
    for (const cardId of eligible)
      (state.clash.defeatedControllers ??= {})[state.cards[cardId].controller] = true;
  for (const cardId of eligible) state.pendingDefeats.push({ cardId, destination });
  for (const cardId of eligible) {
    const player = state.cards[cardId].controller;
    const firstNonClashDefeatInBatch = nonClashControllers && !nonClashControllers.has(player);
    nonClashControllers?.add(player);
    fireTriggers(
      state,
      { event: "defeated", eventCardId: cardId, firstNonClashDefeatInBatch },
      {
        state,
        playerId: state.cards[cardId].controller,
        sourceId: cardId,
      },
    );
  }
  finishReadyDefeats(state);
  return eligible;
}

/** Mark a Clash card defeated if its defense is zero or less (303.5, 704.14b). */
export function defeatIfLethal(
  state: MatchState,
  cardId: string,
  destination: "oblivion" | "banished" = "oblivion",
  nonClashControllers?: Set<PlayerId>,
): boolean {
  const card = state.cards[cardId];
  if (
    !card ||
    card.zone !== "clash" ||
    card.faceDown ||
    getDefinition(state, cardId).cardType !== "clash" ||
    effectiveDefense(state, cardId) > 0
  )
    return false;
  return queueDefeats(state, [cardId], destination, nonClashControllers).length > 0;
}

function finishDefeat(state: MatchState, cardId: string): void {
  const defeat = state.pendingDefeats.find((entry) => entry.cardId === cardId);
  if (!defeat) return;
  state.pendingDefeats = state.pendingDefeats.filter((entry) => entry.cardId !== cardId);
  if (state.cards[cardId]?.zone !== "clash") return;
  const name = getDefinition(state, cardId).name;
  moveCardToZone(state, cardId, defeat.destination, undefined, "defeat");
  // 603.6c. Follow only the Oblivion object created by this defeat.
  if (defeat.shuffleAfterDefeat) {
    executeEffects(
      [{ type: "shuffleIntoOwnerDecks", target: { type: "source", zones: ["oblivion"] } }],
      { state, playerId: state.cards[cardId].owner, sourceId: cardId },
    );
  }
  if (defeat.returnEngaged) {
    executeEffects(
      [
        {
          type: "tutor",
          target: { type: "source", zones: ["oblivion"] },
          controller: "friendly",
          destination: "clash",
          enterEngaged: true,
          amount: 1,
        },
      ],
      { state, playerId: state.cards[cardId].owner, sourceId: cardId },
    );
  }
  logMove(state, {
    type: "clash.defeat",
    message: `${name} is defeated.`,
    public: true,
  });
}

function finishReadyDefeats(state: MatchState): void {
  for (const { cardId } of state.pendingDefeats) {
    const ownTriggerPending = state.pendingTriggers.some(
      (trigger) =>
        trigger.ability.trigger.event === "defeated" &&
        (trigger.context.sourceId === cardId ||
          (trigger.context.eventCardId === cardId &&
            (state.cards[trigger.context.sourceId]?.attachedTo === cardId ||
              trigger.ability.effects.some(
                (effect) =>
                  effect.type === "returnToDeckBottom" && effect.target.type === "eventCard",
              )))),
    );
    const ownChoicePending = state.pendingChoices.some(
      (choice) =>
        choice.sourceId === cardId ||
        (choice.sourceId && state.cards[choice.sourceId]?.attachedTo === cardId),
    );
    if (!ownTriggerPending && !ownChoicePending) finishDefeat(state, cardId);
  }
}

/**
 * Rule 706 - state-based actions. `winnerOverride` resolves both-contenders-
 * dead cases: clash damage favors the attacking player (104.2c), non-clash
 * damage favors the effect's controller (104.2d).
 */
export function checkStateBasedActions(state: MatchState, winnerOverride?: PlayerId): void {
  refreshKeywordGainProhibitions(state);
  if (state.phase.name === "complete") return;
  for (;;) {
    let changed = false;

    for (const card of Object.values(state.cards)) {
      if (
        card.isToken &&
        (card.tokenLeftPlay ||
          !["clash", "clashground", "accessory", "resource"].includes(card.zone))
      ) {
        state.retiredTokens[card.instanceId] = structuredClone(card);
        delete state.cards[card.instanceId];
        state.deckOrder[card.owner] = state.deckOrder[card.owner].filter(
          (id) => id !== card.instanceId,
        );
        state.oblivionOrder[card.owner] = state.oblivionOrder[card.owner].filter(
          (id) => id !== card.instanceId,
        );
        logMove(state, {
          type: "state.tokenCeases",
          public: true,
          message: `${getDefinition(state, card.instanceId).name} ceases to exist after leaving play.`,
        });
        changed = true;
      }
    }
    const batches = state.lethalNonClashBatches;
    delete state.lethalNonClashBatches;
    const seen = batches?.map(() => new Set<PlayerId>());
    for (const card of Object.values(state.cards)) {
      const index = batches?.findIndex(
        (batch) => batch[card.instanceId] === (card.objectVersion ?? 0),
      );
      if (
        defeatIfLethal(
          state,
          card.instanceId,
          "oblivion",
          index === undefined ? undefined : seen?.[index],
        )
      ) {
        changed = true;
      }
    }

    const dead = (["player-one", "player-two"] as const).filter(
      (playerId) => state.players[playerId].health <= 0,
    );
    if (dead.length > 0) {
      const loser = dead.length === 2 ? opponentOf(winnerOverride ?? state.activePlayer) : dead[0];
      state.players[loser].health = Math.min(state.players[loser].health, 0);
      state.phase = {
        name: "complete",
        winner: opponentOf(loser),
        reason: "contenderDefeated",
      };
      logMove(state, {
        type: "framework.gameOver",
        message: `${state.players[loser].name}'s Contender is defeated.`,
        public: true,
      });
      return;
    }

    if (!changed) return;
  }
}
