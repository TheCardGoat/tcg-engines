import { matchesAffiliation } from "@tcg/alpha-clash-types";
import { enterStandby } from "./target-changes.ts";
import { constructedName } from "./constructed.ts";
import { manifestError, payManifest } from "./manifest.ts";
import { activationRequiresX } from "./activation-declarations.ts";
import { continueTriggerOrdering } from "./trigger-order.ts";
import { applyAcJudgeCommand, isAcJudgeCommand } from "./judge.ts";
import { resolveTriggerTarget, resolveTriggerMode } from "./trigger-targets.ts";
import { deckOrderOptions } from "./deck-order-choice.ts";
import { matchesNextReduction, offersZeroCost } from "./next-cost-reductions.ts";
import {
  substitutedCost,
  playPermission,
  permittedPaymentCost,
  permittedBaseCost,
} from "./play-permissions.ts";
import {
  collectChosenSelectors,
  combineModeEffects,
  collectChosenSelectorEntries,
  collectChosenCostSelectorEntries,
  selectorAt,
} from "./target-declarations.ts";
import { resolveActionCopyTarget } from "./action-copies.ts";
import type {
  AcCardDefinition,
  AcColor,
  AcEffect,
  AcResourceCost,
  AcTarget,
} from "@tcg/alpha-clash-types";
import {
  advanceClashAfterWindow,
  ableForcedAttackCard,
  ableMandatoryAttackCard,
  checkClashIntegrity,
  endClash,
  declareObstructors,
  initiateClash,
  passClashStep,
  resolveClashDamage,
} from "./combat.ts";
import {
  checkStateBasedActions,
  drainPendingTriggers,
  executeEffects,
  attachmentPrices,
  sameAttachPayment,
  sameBanishPayment,
  payAttachmentPrice,
  fireTriggers,
  recordAccessoryPrevention,
  matchesCardSelector,
  payTriggerCost,
  payableTriggerResources,
  resolveEffectTargets,
  resolveDiscardChoice,
  loseContenderHealth,
} from "./effects.ts";
import {
  payGraftResources,
  payActivationResources,
  payCostWithColors,
  resourceCostForPayment,
  validateResourcePayment,
  canPayCost,
  declaredResourceCost,
  payCost,
  PORTAL_ACTIVATION_COST,
} from "./resources.ts";
import {
  abilitiesOf,
  drawCards,
  effectiveKeywords,
  detachCard,
  getDefinition,
  isContenderLockedOut,
  isInPlayZone,
  continueOpeningHands,
  isSuppressed,
  targetingCost,
  activeStaticAbilities,
  boundResourceConflict,
  exclusiveNameConflict,
  logMove,
  loseGame,
  restorePrintedFace,
  moveCardToZone,
  sendCardsToOblivionSimultaneously,
  canSendToOblivion,
  answeredTargetObjects,
  oncePerTurnObjectKey,
  voidReplayPermission,
  shuffleInPlace,
  conditionMet,
  actionModeCount,
  isPortalSuppressed,
  abilitiesForActivation,
  canCounterWithGraft,
  canAddWeaponAttachment,
  startingContenderDefinition,
} from "./state.ts";
import {
  opponentOf,
  type AcCommand,
  type CommandResult,
  type EffectContext,
  type MatchState,
  type PlayerId,
  type StandbyItem,
  type AcResourcePayment,
} from "./types.ts";

function fail(state: MatchState, error: string): CommandResult {
  return { success: false, error, state };
}

/** Capture chosen objects before costs can move them (113.6, 400.6). */
function targetObjectVersions(state: MatchState, ids: readonly string[]) {
  return Object.fromEntries(
    ids.filter((id) => state.cards[id]).map((id) => [id, state.cards[id].objectVersion ?? 0]),
  );
}

/**
 * Cards that can be played or activated from hand/accessory always carry a
 * resource cost; Contenders never do and are never played.
 */
function resourceCostOf(definition: AcCardDefinition): AcResourceCost {
  return definition.cardType === "contender" ? { total: 0 } : (definition.cost ?? { total: 0 });
}

function ok(state: MatchState): CommandResult {
  return { success: true, state };
}

/**
 * Collect the `chosen` card selectors of an effect tree (rule 113). Chosen
 * targets must be legal when the card is played/activated (113.6b).
 */
function additionalSendError(
  state: MatchState,
  definition: AcCardDefinition,
  playerId: PlayerId,
  cardId: string,
  ids: readonly string[],
): string | null {
  const cost = definition.cardType === "action" ? definition.additionalSend : undefined;
  const eligible = cost
    ? resolveEffectTargets(state, cost.target, { state, playerId, sourceId: cardId })
    : [];
  return ids.length !== (cost?.amount ?? 0) ||
    new Set(ids).size !== ids.length ||
    ids.some((id) => !eligible.includes(id) || !canSendToOblivion(state, id))
    ? "Declare the required cards to send as the additional play cost."
    : null;
}
function payAdditionalSend(state: MatchState, playerId: PlayerId, ids: readonly string[]): void {
  sendCardsToOblivionSimultaneously(state, ids, playerId);
  for (const id of ids)
    logMove(state, {
      playerId,
      type: "cost.additionalSend",
      public: true,
      message: `${getDefinition(state, id).name} is sent to Oblivion as an additional play cost.`,
    });
}

function declaredMode(
  state: MatchState,
  definition: AcCardDefinition,
  sourceId: string,
  modeIndex?: number,
  modeIndices?: readonly number[],
): { effects: readonly AcEffect[]; label?: string } | string {
  const modal =
    definition.cardType === "action" ||
    (definition.cardType === "accessory" && definition.subtype === "trap")
      ? definition
      : undefined;
  if (!modal?.modes) {
    if (modeIndex !== undefined || modeIndices !== undefined)
      return "That card has no declared modes.";
    return { effects: modal?.effects ?? [] };
  }
  const indices = modeIndices ?? (modeIndex === undefined ? [] : [modeIndex]);
  const count = actionModeCount(state, modal, state.cards[sourceId]);
  if (
    (modeIndices !== undefined && modeIndex !== undefined) ||
    indices.length !== count ||
    new Set(indices).size !== indices.length ||
    indices.some((index) => !Number.isInteger(index) || !modal.modes?.[index])
  )
    return count === 1
      ? "Declare a legal mode before payment (rule 702.1a)."
      : "Declare the required distinct legal modes before payment (rule 702.1a/d).";
  const source = state.cards[sourceId];
  const selected = [...indices]
    .sort((left, right) => left - right)
    .map((index) => modal.modes![index]);
  if (
    selected.some(
      (mode) => mode.condition && (!source || !conditionMet(state, mode.condition, source)),
    )
  )
    return "That mode's declaration condition is not met.";
  return {
    effects: [...(count > 1 ? modal.effects : []), ...combineModeEffects(selected)],
    label: selected.map((mode) => mode.label).join("; "),
  };
}

/**
 * Rule 113.6b - an effect that requires a target can't be played unless a
 * legal target exists for every chosen selector. Returns an error message
 * when the player-supplied target is missing or illegal.
 */
function applyTargetingCost(
  state: MatchState,
  payer: PlayerId,
  cost: AcResourceCost,
  effects: readonly AcEffect[],
  declared: readonly string[] | undefined,
  targetId?: string,
  targetIds?: readonly string[],
): AcResourceCost {
  const ids = [...(targetId ? [targetId] : []), ...(targetIds ?? [])];
  const slots = collectChosenSelectorEntries(effects).map((entry) => ids[entry.index]);
  const extra = targetingCost(state, payer, [...slots, ...(declared ?? [])]);
  return extra
    ? {
        ...cost,
        total:
          Math.max(
            cost.total,
            Object.values(cost.pips ?? {}).reduce((sum, n) => sum + n, 0),
          ) + extra,
      }
    : cost;
}

function chosenTargetsError(
  state: MatchState,
  effects: readonly AcEffect[],
  playerId: PlayerId,
  sourceId: string,
  targetId?: string,
  targetIds?: readonly string[],
  xValue?: number,
): string | null {
  const entries = collectChosenSelectorEntries(effects);
  const selectors = entries.map((entry) => entry.target);
  const declaredTargetIds = [...(targetId ? [targetId] : []), ...(targetIds ?? [])];
  const indices = selectors.flatMap((target) => (target.type === "declared" ? [target.index] : []));
  const requiredIndices = selectors.flatMap((target) =>
    target.type === "declared" && !target.optional ? [target.index] : [],
  );
  const minimum = requiredIndices.length ? Math.max(...requiredIndices) + 1 : 0;
  if (
    indices.length &&
    (declaredTargetIds.length < minimum || declaredTargetIds.length > Math.max(...indices) + 1)
  )
    return "Declare every target required by this card before payment (rule 113.6b).";
  for (const { target: spec, index } of entries) {
    if (spec.type === "declared" && spec.optional && !declaredTargetIds[spec.index]) continue;
    const resolved = resolveEffectTargets(state, spec, {
      state,
      playerId,
      sourceId,
      xValue,
      targetId: spec.type === "declared" ? targetId : declaredTargetIds[index],
      hostTargetId: declaredTargetIds[1],
      declaredTargetIds,
    });
    if (resolved.length === 0) {
      return "That card requires a legal target for its effect (rule 113.6b).";
    }
  }
  return null;
}

/** Declare every target before costs are paid (601.1c, 113.6b). */
function declaredTargetsFor(
  state: MatchState,
  definition: AcCardDefinition,
  playerId: PlayerId,
  sourceId: string,
  targetId?: string,
  targetIds?: readonly string[],
  xValue?: number,
): readonly string[] | string | undefined {
  if (definition.cardType !== "action" || !definition.targetDeclaration) return undefined;
  const requirement = definition.targetDeclaration;
  const ids = [...(targetId ? [targetId] : []), ...(targetIds ?? [])];
  if (requirement.condition && !conditionMet(state, requirement.condition, state.cards[sourceId])) {
    return ids.length ? "This targeting condition is not met." : [];
  }
  const count = requirement.countX ? (xValue ?? 0) + Number(!!requirement.finalTarget) : undefined;
  const min = requirement.countX
    ? requirement.upToX
      ? Number(!!requirement.finalTarget)
      : (count ?? 0)
    : requirement.min;
  const max = requirement.countX ? (count ?? 0) : requirement.max;
  const size = requirement.pairedTarget ? ids.length / 2 : ids.length;
  if (!Number.isInteger(size)) return "Declare the same number of targets in each group.";
  if (size < min || size > max || new Set(ids).size !== ids.length)
    return `Declare ${min} to ${max} distinct targets${requirement.pairedTarget ? " per group" : ""}.`;
  for (const [index, id] of ids.entries()) {
    const selector = selectorAt(requirement, index, ids.length);
    if (
      !resolveEffectTargets(
        state,
        { ...selector, chosen: true },
        { state, playerId, sourceId, targetId: id, xValue },
      ).includes(id)
    )
      return "Every declared target must be legal before payment (rule 113.6b).";
  }
  return ids;
}

function consumePipSubstitution(
  state: MatchState,
  playerId: PlayerId,
  definition: AcCardDefinition,
  paid = 0,
) {
  if (definition.cardType !== "clash") return;
  const choices = state.nextClashPipSubstitution;
  const grant = choices?.[playerId];
  if (!grant || !choices) return;
  delete choices[playerId];
  if (paid > 0) loseContenderHealth(state, playerId, paid * grant.healthLoss, grant.sourceId);
}

function consumeNextReduction(
  state: MatchState,
  definition: AcCardDefinition,
  playerId: PlayerId,
  scope: "play" | "trapActivation",
): void {
  state.nextReduction[playerId] = state.nextReduction[playerId].filter(
    (pending) => !matchesNextReduction(pending, definition, scope),
  );
}

/**
 * Rule 107.3b/115.4 - resolve the payable cost for a definition, folding in
 * the declared X value when the cost has an [X]. Returns an error message for
 * missing/illegal declarations.
 */

/**
 * Add generic play-cost increases before reductions (601.1f).
 */
function applyPlayCostIncreases(
  state: MatchState,
  cost: AcResourceCost,
  cardId: string,
): AcResourceCost {
  let increase = 0;
  for (const view of activeStaticAbilities(state)) {
    const modifier = view.ability.playCostIncrease;
    if (!modifier) continue;
    if (
      modifier.firstOfType &&
      (state.cardsPlayedThisTurn[state.cards[cardId].controller][
        getDefinition(state, cardId).cardType
      ] ?? 0) > 0
    )
      continue;
    if (modifier.target.type === "card") {
      if (
        !matchesCardSelector(
          state,
          modifier.target,
          state.cards[cardId],
          view.source.controller,
          undefined,
          view.source.instanceId,
        )
      )
        continue;
    } else if (modifier.target.type === "self") {
      if (view.source.instanceId !== cardId) continue;
    } else continue;
    increase += modifier.amount;
  }
  const definition = getDefinition(state, cardId);
  const self = definition.cardType === "action" ? definition.selfCostIncrease : undefined;
  let pips = cost.pips;
  if (self) {
    // Validate costs without mutating the physical proposal before payment succeeds.
    const proposedState: MatchState = {
      ...state,
      cards: { ...state.cards, [cardId]: { ...state.cards[cardId], zone: "standby" } },
    };
    const extra = Math.max(
      0,
      Math.floor(
        typeof self.amount === "number"
          ? self.amount
          : resolveEffectTargets(proposedState, self.amount.target, {
              state: proposedState,
              playerId: state.cards[cardId].controller,
              sourceId: cardId,
            }).length * (self.amount.times ?? 1),
      ),
    );
    increase += extra;
    if (self.color) pips = { ...pips, [self.color]: (pips?.[self.color] ?? 0) + extra };
  }
  return { ...cost, total: cost.total + increase, ...(pips ? { pips } : {}) };
}

/** Sum matching generic play-cost reductions (115.4). */
function getPlayCostReduction(
  state: MatchState,
  definition: AcCardDefinition,
  playerId: PlayerId,
  cardId: string,
  scope: "play" | "trapActivation",
): number {
  let reduction = 0;
  for (const view of activeStaticAbilities(state)) {
    const ability = view.ability;
    if (ability.kind !== "static" || !ability.playCostReduction) continue;
    if (ability.playCostReduction.fromOutsideHand && scope !== "play") continue;
    if (ability.playCostReduction.fromOutsideHand && state.cards[cardId]?.zone === "hand") continue;
    // Colored reductions shrink the named pip separately (see the colored
    // pass in applyPlayCostReductions).
    if (
      ability.playCostReduction.color ||
      ability.playCostReduction.anyColor ||
      ability.playCostReduction.colors
    )
      continue;
    if (ability.playCostReduction.target.type !== "card") continue;
    const selector = ability.playCostReduction.target;
    if (
      !matchesCardSelector(
        state,
        selector,
        state.cards[cardId],
        view.source.controller,
        undefined,
        view.source.instanceId,
      )
    )
      continue;
    reduction += ability.playCostReduction.amount;
  }
  return reduction;
}

/**
 * Apply play-cost reductions to a declared cost, reducing the total
 * resource cost (to a minimum of zero).
 */
function applyPlayCostReductions(
  state: MatchState,
  cost: AcResourceCost,
  definition: AcCardDefinition,
  playerId: PlayerId,
  cardId: string,
  scope: "play" | "trapActivation" = "play",
): AcResourceCost {
  let reduction = getPlayCostReduction(state, definition, playerId, cardId, scope);
  // The pending one-shot reduction ("the next card you play this turn costs
  // N less") applies to the first matching play and is then spent.
  for (const pending of state.nextReduction[playerId]) {
    if (matchesNextReduction(pending, definition, scope)) {
      if (pending.color) {
        // "costs U less": the colored pip requirement shrinks with the total.
        const pips: Partial<Record<AcColor, number>> = { ...cost.pips };
        const color = pending.color;
        const amount = Math.min(pips[color] ?? 0, pending.amount);
        pips[color] = Math.max(0, (pips[color] ?? 0) - amount);
        cost = { total: Math.max(0, cost.total - amount), pips };
      }
      if (!pending.color) reduction += pending.amount;
    }
  }
  // Colored static reductions ("costs U less"): shrink the named pip, then
  // the total, before plain total reductions apply.
  for (const view of activeStaticAbilities(state)) {
    const ability = view.ability;
    if (
      ability.kind !== "static" ||
      !ability.playCostReduction ||
      (!ability.playCostReduction.color &&
        !ability.playCostReduction.anyColor &&
        !ability.playCostReduction.colors)
    )
      continue;
    const reduction = ability.playCostReduction;
    if (
      reduction.firstOfType &&
      (state.cardsPlayedThisTurn[playerId][definition.cardType] ?? 0) > 0
    )
      continue;
    if (reduction.fromOutsideHand && scope !== "play") continue;
    if (reduction.fromOutsideHand && state.cards[cardId]?.zone === "hand") continue;
    if (reduction.target.type === "card") {
      if (
        !matchesCardSelector(
          state,
          reduction.target,
          state.cards[cardId],
          view.source.controller,
          undefined,
          view.source.instanceId,
        )
      )
        continue;
    } else if (reduction.target.type === "self") {
      if (view.source.instanceId !== cardId) continue;
    } else continue;
    if (reduction.colors) {
      const prices = reduction.colors.flatMap((color) => {
        const matched = Math.min(reduction.amount, cost.pips?.[color] ?? 0);
        if (!matched) return [];
        return [
          {
            ...cost,
            total: Math.max(0, cost.total - matched),
            pips: { ...cost.pips, [color]: (cost.pips?.[color] ?? 0) - matched },
          },
        ];
      });
      cost = prices.find((c) => canPayCost(state, playerId, c)) ?? prices[0] ?? cost;
      continue;
    }
    const color =
      reduction.color ?? Object.entries(cost.pips ?? {}).find(([, amount]) => amount > 0)?.[0];
    if (color === undefined) {
      if (reduction.anyColor) cost = { ...cost, total: Math.max(0, cost.total - reduction.amount) };
      continue;
    }
    const pipColor = ["black", "blue", "green", "red", "white"].find((value) => value === color);
    if (!pipColor) continue;
    const chosenColor: AcColor =
      pipColor === "black"
        ? "black"
        : pipColor === "blue"
          ? "blue"
          : pipColor === "green"
            ? "green"
            : pipColor === "red"
              ? "red"
              : "white";
    const available = cost.pips?.[chosenColor] ?? 0;
    const applied = Math.min(available, reduction.amount);
    if (applied <= 0) continue;
    cost = {
      total: Math.max(0, cost.total - applied),
      pips: { ...cost.pips, [chosenColor]: available - applied },
    };
  }
  if (reduction <= 0) return cost;
  return { ...cost, total: Math.max(0, cost.total - reduction) };
}

/** 601.1f-g. A printed copy discount permits any number up to its cap. */
function discardPlayCostValid(
  state: MatchState,
  definition: AcCardDefinition,
  ids: readonly string[],
  mandatory: number,
): boolean {
  const discount = definition.cardType === "action" ? definition.discardCostReduction : undefined;
  const count = ids.length - mandatory;
  if (count === 0) return true;
  if (!discount || count < 0 || count > discount.amount) return false;
  if (!discount.perCopy) return count === discount.amount;
  const name = constructedName(definition.name);
  return (
    ids.filter((id) => state.cards[id] && constructedName(getDefinition(state, id).name) === name)
      .length >= count
  );
}

function applyDiscardPlayDiscount(
  cost: AcResourceCost,
  definition: AcCardDefinition,
  count: number,
): AcResourceCost {
  const discount = definition.cardType === "action" ? definition.discardCostReduction : undefined;
  const extra = count - (definition.additionalDiscard ?? 0);
  if (!discount || extra <= 0) return cost;
  const color = discount.perCopy ?? discount.color;
  if (color) {
    const required = cost.pips?.[color] ?? 0;
    const paid = Math.min(required, (discount.perCopy ? extra : 1) * discount.reduction);
    return {
      ...cost,
      pips: { ...cost.pips, [color]: required - paid },
      total: Math.max(0, cost.total - paid),
    };
  }
  const colored = Object.values(cost.pips ?? {}).reduce((total, value) => total + (value ?? 0), 0);
  return { ...cost, total: Math.max(colored, cost.total - discount.reduction) };
}

function applySacrificeCostReduction(
  state: MatchState,
  cost: AcResourceCost,
  definition: AcCardDefinition,
  playerId: PlayerId,
  sourceId: string,
  ids: readonly string[],
): AcResourceCost | string {
  if (!ids.length) return cost;
  const discount =
    definition.cardType === "action" ||
    (definition.cardType === "accessory" && definition.subtype === "trap")
      ? definition.sacrificeCostReduction
      : undefined;
  if (
    !discount ||
    (discount.condition && !conditionMet(state, discount.condition, state.cards[sourceId])) ||
    ids.length > discount.max ||
    new Set(ids).size !== ids.length ||
    ids.some(
      (id) =>
        !state.cards[id] ||
        state.cards[id].controller !== playerId ||
        state.cards[id].zone !== "clash" ||
        state.cards[id].faceDown ||
        !canSendToOblivion(state, id) ||
        getDefinition(state, id).cardType !== "clash",
    )
  )
    return "That sacrifice cannot reduce this card's cost.";
  const amount = ids.reduce((sum, id) => {
    const card = getDefinition(state, id);
    return (
      sum +
      (discount.perCard === "specificResources"
        ? "cost" in card
          ? Object.values(card.cost.pips ?? {}).reduce((total, pip) => total + pip, 0)
          : 0
        : discount.perCard)
    );
  }, 0);
  // 115.6b/c: colored reductions cannot remove generic resources beyond the pips.
  const reduction = Math.min(cost.pips?.[discount.color] ?? 0, amount);
  return {
    ...cost,
    total: Math.max(0, cost.total - reduction),
    pips: {
      ...cost.pips,
      [discount.color]: Math.max(0, (cost.pips?.[discount.color] ?? 0) - reduction),
    },
  };
}

function countSelfCostDiscount(
  state: MatchState,
  playerId: PlayerId,
  cardId: string,
  value: {
    target: AcTarget;
    distinctColors?: true;
    distinctNames?: true;
    times?: number;
    minus?: number;
  },
): number {
  // 601.1a: cost calculation sees the proposed card in Standby. Keep this
  // view local so quoting or rejecting payment never mutates the live zones.
  const source = state.cards[cardId];
  const proposed: MatchState = source
    ? {
        ...state,
        cards: { ...state.cards, [cardId]: { ...source, zone: "standby", controller: playerId } },
      }
    : state;
  const targets = resolveEffectTargets(proposed, value.target, {
    state: proposed,
    playerId,
    sourceId: cardId,
  });
  const count = value.distinctColors
    ? new Set(targets.flatMap((id) => getDefinition(state, id).colors)).size
    : value.distinctNames
      ? new Set(targets.map((id) => getDefinition(state, id).name)).size
      : targets.length;
  return count * (value.times ?? 1) - (value.minus ?? 0);
}

/** Maximum independently optional pip reductions for the current declaration (115.6, 601.1f). */
export function optionalSelfCostReductionCountLimit(
  state: MatchState,
  playerId: PlayerId,
  cardId: string,
): number | undefined {
  const card = state.cards[cardId];
  if (!card) return;
  const definition = getDefinition(state, cardId);
  const self = "selfCostReduction" in definition ? definition.selfCostReduction : undefined;
  if (!self?.optional || !self.chooseCount) return;
  const counted = Object.entries(self.pips ?? {}).filter(([, value]) => typeof value === "object");
  if (counted.length !== 1) return;
  if (self.condition && !conditionMet(state, self.condition, { ...card, controller: playerId }))
    return 0;
  const [color, amount] = counted[0];
  if (typeof amount !== "object") return;
  const initial = resourceCostOf(definition).pips;
  const pip = Object.entries(initial ?? {}).find(([key]) => key === color)?.[1] ?? 0;
  return Math.min(pip, Math.max(0, countSelfCostDiscount(state, playerId, cardId, amount)));
}

function applySelfCostReduction(
  state: MatchState,
  cost: AcResourceCost,
  definition: AcCardDefinition,
  playerId: PlayerId,
  cardId: string,
  decline = false,
  declinedConditionalDiscounts: readonly number[] = [],
  chosenCount?: number,
): AcResourceCost {
  if (decline) return cost;
  if (!("selfCostReduction" in definition)) return cost;
  const self = definition.selfCostReduction;
  if (!self) return cost;
  const card = state.cards[cardId];
  if (!card) return cost;
  if (self.condition && !conditionMet(state, self.condition, card)) return cost;
  if (self.amount === "all") {
    // "Without paying its resource cost": the whole cost including pips.
    return { total: 0 };
  }
  let reduced = cost;
  if (self.pips) {
    // "Reduce ... by BBB": named colored pips shrink before payment.
    const pips: Partial<Record<AcColor, number>> = { ...reduced.pips };
    let matched = 0;
    for (const color of ["white", "blue", "black", "red", "green"] as const) {
      const value = self.pips[color];
      if (value === undefined) continue;
      const count =
        typeof value === "number"
          ? value
          : (chosenCount ?? countSelfCostDiscount(state, playerId, cardId, value));
      const reduction = Math.min(pips[color] ?? 0, Math.max(0, count));
      matched += reduction;
      pips[color] = (pips[color] ?? 0) - reduction;
    }
    reduced = { ...reduced, total: Math.max(0, reduced.total - matched), pips };
  }
  for (const [index, discount] of (self.conditionalPips ?? []).entries()) {
    if (declinedConditionalDiscounts.includes(index)) continue;
    if (!conditionMet(state, discount.condition, card)) continue;
    const pips = { ...reduced.pips };
    let matched = 0;
    for (const color of ["white", "blue", "black", "red", "green"] as const) {
      const reduction = Math.min(pips[color] ?? 0, discount.pips[color] ?? 0);
      matched += reduction;
      pips[color] = (pips[color] ?? 0) - reduction;
    }
    reduced = { ...reduced, total: Math.max(0, reduced.total - matched), pips };
  }
  const amount = self.amount
    ? typeof self.amount === "number"
      ? self.amount
      : countSelfCostDiscount(state, playerId, cardId, self.amount)
    : 0;
  if (amount <= 0) return reduced;
  return { ...reduced, total: Math.max(0, reduced.total - amount) };
}

/** 115.8a and 107.3b. Manifest or another declared payment already uses the alternative slot. */
function zeroCostPayment(
  state: MatchState,
  playerId: PlayerId,
  definition: AcCardDefinition,
  decline: boolean | undefined,
  xValue: number | undefined,
  otherAlternative: boolean,
): boolean | string {
  const available = offersZeroCost(state, playerId, definition);
  if (decline && !available) return "There is no zero play cost to decline.";
  if (!available || decline || otherAlternative) return false;
  if (xValue) return "X must be zero when playing without the resource cost (rule 107.3b).";
  return true;
}

function declaredCost(definition: AcCardDefinition, xValue?: number): AcResourceCost | string {
  const base = resourceCostOf(definition);
  if (!base.x) {
    if (xValue !== undefined) return "That card has no [X] in its resource cost.";
    return base;
  }
  if (xValue === undefined || !Number.isSafeInteger(xValue) || xValue < 0) {
    return "Declare an X value (a non-negative integer) for that card's [X] cost (rule 107.3b).";
  }
  return declaredResourceCost(base, xValue);
}

function payWeaponCost(
  state: MatchState,
  command: Extract<AcCommand, { type: "attachWeapon" | "detachWeapon" }>,
  includeNext: boolean,
): string | null {
  const spend = command.type === "attachWeapon" ? command.spendTemper : undefined;
  const prices = attachmentPrices(state, command.weaponId, command.playerId, includeNext).filter(
    (entry) =>
      entry.spendTemper === spend &&
      entry.diminishForAttach ===
        (command.type === "attachWeapon" ? command.diminishForAttach : undefined) &&
      entry.sendForAttachId === command.sendForAttachId &&
      sameBanishPayment(entry.banishForAttachIds, command.banishForAttachIds) &&
      entry.spendTemperCount ===
        (command.type === "attachWeapon" ? command.spendTemperCount : undefined) &&
      sameAttachPayment(
        entry.spendCounters,
        command.type === "attachWeapon" ? command.spendCounters : undefined,
      ),
  );
  const price =
    command.costOption === undefined
      ? (prices.find((entry) => entry.payable) ?? prices[0])
      : prices.find((entry) => entry.option === command.costOption);
  if (!price) return "That Weapon has no such attach cost.";
  return payAttachmentPrice(state, command.weaponId, command.playerId, price);
}

/** Guards applying to every command (pending choices block everything else). */
function guardCommand(state: MatchState, command: AcCommand): string | null {
  if (state.phase.name === "complete" && command.type !== "concede") {
    return "The match is complete.";
  }
  if (
    state.pendingChoices.length > 0 &&
    command.type !== "resolveChoice" &&
    command.type !== "concede"
  ) {
    return "A pending choice must be resolved first.";
  }
  if (
    state.responseWindow &&
    command.type !== "respond" &&
    command.type !== "pass" &&
    command.type !== "concede" &&
    command.type !== "resolveChoice" &&
    command.type !== "activateAbility"
  ) {
    // activateAbility is allowed through: its own handler validates whether
    // the ability is a legal counter activation for the open window.
    return "A response window is open; you may only respond or pass.";
  }
  if (
    state.responseWindow &&
    (command.type === "respond" || command.type === "pass") &&
    command.playerId !== state.responseWindow.openFor
  ) {
    return "The response window is open for the other player.";
  }
  return null;
}

/** 304.10. A set Trap revealed by an effect still functions as a Trap.
 * An activation already on Standby cannot be activated a second time. */
export function canActivateSetCard(state: MatchState, cardId: string): boolean {
  const card = state.cards[cardId];
  if (card?.zone !== "accessory" || state.standby.some((item) => item.cardId === cardId))
    return false;
  const face = getDefinition(state, cardId);
  return (
    card.faceDown ||
    (face.cardType === "accessory" && face.subtype === "trap") ||
    ("keywords" in face && !!face.keywords?.includes("ambush") && card.setOnTurn !== undefined)
  );
}

function inHand(state: MatchState, cardId: string, playerId: PlayerId): boolean {
  const card = state.cards[cardId];
  return card !== undefined && card.controller === playerId && card.zone === "hand";
}

/** Rule 704.7c/704.19c/302.7 - name-based play restrictions. */

function playLimitCount(
  state: MatchState,
  playerId: PlayerId,
  cardType: AcCardDefinition["cardType"],
  names?: readonly string[],
): number {
  return names
    ? [...new Set(names.map((name) => name.toLowerCase()))].reduce(
        (total, name) => total + (state.cardsPlayedByNameThisTurn[playerId][name] ?? 0),
        0,
      )
    : (state.cardsPlayedThisTurn[playerId][cardType] ?? 0);
}
function limitNamesMatch(names: readonly string[], name: string): boolean {
  return names.some((candidate) => candidate.toLowerCase() === name.toLowerCase());
}

function nameRestrictionError(
  state: MatchState,
  definitionId: string,
  playerId: PlayerId,
): string | null {
  const definition = state.definitions[definitionId];
  // A named restriction on this play applies before entry and survives a prior negation.
  for (const ability of abilitiesOf(definition)) {
    const limit = ability.kind === "static" ? ability.playLimit : undefined;
    if (
      limit?.controller === "friendly" &&
      limit.names &&
      (!limit.cardTypes || limit.cardTypes.includes(definition.cardType)) &&
      limitNamesMatch(limit.names, definition.name) &&
      playLimitCount(state, playerId, definition.cardType, limit.names) >= limit.amount
    )
      return `A named play limit prevents playing another ${definition.name} this turn.`;
  }
  if (exclusiveNameConflict(state, definition, playerId))
    return `Only one copy of "${definition.name}" can be under your control (Exclusive).`;
  if (definition.cardType === "clashground") {
    const duplicate = Object.values(state.cards).some((card) => {
      if (card.controller !== playerId || card.zone !== "clashground") return false;
      return state.definitions[card.definitionId].name === definition.name;
    });
    if (duplicate) {
      return `You can't play a Clashground with the same name as one you control (rule 302.7).`;
    }
  }
  return null;
}

function beginTurn(state: MatchState, playerId: PlayerId): void {
  state.activePlayer = playerId;
  state.playPermissions = state.playPermissions.filter(
    (p) => p.untilNextTurn && p.playerId !== playerId,
  );
  state.turnNumber += 1;
  state.players[playerId].turnsTaken += 1;
  state.oncePerTurnUsed = {};
  state.manifestedThisTurn = { "player-one": false, "player-two": false };
  state.namedManifestThisTurn = {};
  state.forbiddenPlayNames = undefined;
  state.clashgroundsLeftPlayThisTurn = {};
  if (state.drawsRestrictedUntil) delete state.drawsRestrictedUntil[playerId];
  state.diminishedThisTurn = {};
  state.resolvedWrathThisTurn = {};
  delete state.preventedByAccessoryThisTurn;
  delete state.firstClashDamageThisTurn;
  state.markedOpposingClashThisTurn = {};
  state.exhaustedOwnCardThisTurn = {};
  state.sentOwnClashThisTurn = {};
  state.resolvedVictoryThisTurn = {};
  delete state.contenderWeaponEnteredThisTurn;
  state.victoryTriggersThisTurn = {};
  state.discoversResolvedThisTurn = {};
  state.clashDamageToOpponentThisTurn = {};
  state.graftActivationsThisTurn = {};
  state.buffedTargetsThisTurn = {};
  state.healthGainedThisTurn = { "player-one": 0, "player-two": 0 };
  state.healthLostThisTurn = { "player-one": 0, "player-two": 0 };
  state.basicActionsPlayedThisTurn = { "player-one": 0, "player-two": 0 };
  state.nonRelicAccessoriesPlayedOrSetThisTurn = { "player-one": 0, "player-two": 0 };
  state.harbingerTokenClashHitsThisTurn = { "player-one": 0, "player-two": 0 };
  state.tokenCreationEventsThisTurn = { "player-one": {}, "player-two": {} };
  state.activationColorsThisTurn = undefined;
  state.clashgroundsEnteredThisTurn = {};
  state.portalActivatedThisTurn = false;
  state.nextClashPipSubstitution = {};
  delete state.firstClashPlays;
  delete state.nextEntryGrants;
  state.clashToBottomByController = {};
  state.cardsPlayedThisTurn = { "player-one": {}, "player-two": {} };
  state.cardsPlayedByNameThisTurn = { "player-one": {}, "player-two": {} };
  state.cardsPlayedBySubtypeThisTurn = { "player-one": {}, "player-two": {} };
  state.nextAttachReduction = { "player-one": undefined, "player-two": undefined };
  state.discardedThisTurn = { "player-one": 0, "player-two": 0 };
  state.drawnThisTurn = { "player-one": 0, "player-two": 0 };
  state.discardedObjectsThisTurn = {};
  state.sentObjectsThisTurn = {};
  state.readiedClashesThisTurn = {};
  state.sentToOblivionThisTurn = { "player-one": 0, "player-two": 0 };
  state.clashSentThisTurn = {};
  state.clashAmbushedThisTurn = 0;
  delete state.ambushFromHand;
  state.clashReturnedToHandThisTurn = { "player-one": 0, "player-two": 0 };
  state.clashEnteredThisTurn = { "player-one": 0, "player-two": 0 };
  state.banishedThisTurn = { "player-one": 0, "player-two": 0 };
  state.defeatedThisTurn = [];
  state.defeatedOrSentClashTokensThisTurn = [];
  state.defeatedCountersThisTurn = [];
  state.attackedCardIdsThisTurn = [];
  state.attackDeclarationLimitByPlayer = {};
  state.attackedContenderThisTurn = { "player-one": false, "player-two": false };
  state.attacksDeclaredByPlayer = { "player-one": 0, "player-two": 0 };
  state.attackAttackerTypesByPlayer = { "player-one": [], "player-two": [] };
  state.damageDealtBySourceThisTurn = {};
  state.delayedClashDamageTriggers = [];
  state.delayedDefeatTriggers = [];
  delete state.nextNonClashDefeat;
  state.nonClashDamageDealtByPlayer = { "player-one": 0, "player-two": 0 };
  state.preventClashStatIncreases = { "player-one": false, "player-two": false };
  state.clashgroundPlayLocks = state.clashgroundPlayLocks.filter(
    (lock) => !(lock.expires === "startOfGrantedNextTurn" && lock.grantedBy === playerId),
  );
  // "Until the start of your next turn" mods expire as this turn begins.
  for (const card of Object.values(state.cards)) {
    card.distracted = false;
    card.distractedThisTurn = false;
    card.temporaryMods = card.temporaryMods.flatMap((mod) => {
      if (mod.grantedBy !== playerId) return [mod];
      if (mod.expires === "startOfGrantedNextTurn") return [];
      if (mod.expires === "endOfGrantedNextTurn")
        return [{ ...mod, expires: "endOfTurn" as const }];
      return [mod];
    });
  }
  for (const player of ["player-one", "player-two"] as const)
    state.nextReduction[player] = state.nextReduction[player].filter(
      (pending) => (pending.expiresAtTurn ?? Infinity) >= state.turnNumber,
    );
  state.pendingTurnStart = true;
  state.phase = { name: "expansion", step: "resource" };
  fireTriggers(state, { event: "startOfTurn" }, { state, playerId, sourceId: playerId });
  drainPendingTriggers(state);
}

function finishTurnStart(state: MatchState): void {
  const playerId = state.activePlayer;
  state.pendingTurnStart = false;
  if (state.turnNumber === 1) {
    // Rule 502.1 - the first player skips their first Ready and Draw Step.
    return;
  }
  const readied: string[] = [];
  for (const card of Object.values(state.cards)) {
    // Rule 703.18a.2/.5: use the owner, even if control has changed.
    if (card.exhausted && card.owner === playerId) {
      card.exhausted = false;
      continue;
    }
    if (card.exhausted) continue;
    if (card.controller === playerId && !card.ready) {
      card.ready = true;
      if (card.zone === "clash" && getDefinition(state, card.instanceId).cardType === "clash")
        readied.push(card.instanceId);
    }
  }
  // 502.1a, 502.2. Complete the simultaneous Ready Step, then resolve its
  // triggers before opening the Draw Step. A returned host may be the draw.
  state.pendingDrawStep = true;
  for (const id of readied)
    fireTriggers(
      state,
      { event: "hostReadied", sourceId: id, eventCardId: id },
      { state, playerId, sourceId: id },
    );
  drainPendingTriggers(state);
}
function startDrawStep(state: MatchState): void {
  const playerId = state.activePlayer;
  state.pendingDrawStep = false;
  state.pendingExpansionDraw = true;
  state.phase = { name: "expansion", step: "draw" };
  fireTriggers(state, { event: "startOfDrawStep" }, { state, playerId, sourceId: playerId });
  drainPendingTriggers(state);
}

function finishExpansionDraw(state: MatchState): void {
  const playerId = state.activePlayer;
  state.pendingExpansionDraw = false;
  state.phase = { name: "expansion", step: "resource" };
  const drawModifiers = activeStaticAbilities(state);
  executeEffects(
    [
      {
        type: "draw",
        controller: "friendly",
        duringDrawStep: true,
        amount:
          1 + drawModifiers.reduce((sum, view) => sum + (view.ability.expansionDrawExtra ?? 0), 0),
      },
    ],
    { state, playerId, sourceId: state.players[playerId].contenderId },
  );
  for (const view of drawModifiers)
    for (let i = 0; i < (view.ability.expansionDiscard ?? 0); i++) {
      const effects: AcEffect[] = [
        {
          type: "chooseTarget",
          prompt: "Choose a card to discard after the Expansion draw",
          target: { type: "card", controller: "friendly", zones: ["hand"] },
          effects: [{ type: "discardTarget" }],
        },
      ];
      const context = { playerId, sourceId: view.source.instanceId };
      const choiceIndex = state.pendingChoices.length - 1;
      if (choiceIndex >= 0) {
        // Rule 609.9a: finish every nested replacement and remaining draw first.
        // Later discards also enumerate the hand only after earlier discards finish.
        const choice = state.pendingChoices[choiceIndex];
        state.pendingChoices[choiceIndex] = {
          ...choice,
          continuations: [...(choice.continuations ?? []), { effects, context }],
        };
      } else executeEffects(effects, { state, ...context });
    }
  checkStateBasedActions(state);
}

/**
 * Resolve the top Standby object (rule 409.5 - LIFO). Card plays enter play
 * or resolve their effects; activated Traps/Ambush copies resolve from the
 * Accessory Zone.
 */
function resolveTopStandby(state: MatchState): void {
  const item = state.standby.pop();
  if (!item) return;
  if (!item.cardId) {
    if (item.effects) {
      executeEffects(
        item.trapActivation
          ? [...item.effects, { type: "finishTrapResolution", abilityOnly: true }]
          : item.effects,
        {
          state,
          playerId: item.controller,
          resolvedController: item.controller,
          sourceId: item.sourceId ?? item.id,
          answeredPlayInitialCost: item.answeredPlayInitialCost,
          drawnAtPlay: item.drawnAtPlay,
          playCostTotal: item.playCostTotal,
          paidResourceIds: item.paidResourceIds,
          paidResourceColors: item.paidResourceColors,
          playedFrom: item.playedFrom,
          answeredStandbyId: item.answeredStandbyId,
          answeredTargets: item.answeredTargets,
          bindings:
            item.grantingCard &&
            (state.cards[item.grantingCard.id]?.objectVersion ?? 0) ===
              item.grantingCard.objectVersion
              ? { grantingCard: item.grantingCard.id }
              : undefined,
          sourceObjectVersion: item.sourceObjectVersion,
          targetObjectVersions: item.targetObjectVersions,
          targetObjectVersionsByIndex: item.targetObjectVersionsByIndex,
          targetId: item.targetId,
          declaredTargetIds: item.declaredTargetIds,
          selectedCardIds: item.selectedCardIds,
          hostTargetId: item.hostTargetId,
          effectTargets: item.effectTargets,
          effectHostTargets: item.effectHostTargets,
          xValue: item.xValue,
        },
      );
    }
    return;
  }
  const card = state.cards[item.cardId];
  const definition = getDefinition(state, item.cardId);
  // An Action/card that has already left Standby cannot resolve as that play.
  if (
    !item.trapActivation &&
    (card.zone !== "standby" ||
      (item.sourceObjectVersion !== undefined &&
        item.sourceObjectVersion !== (card.objectVersion ?? 0)))
  )
    return;
  // Rule 113.6 - remember the declared chosen target so the card's later
  // triggered abilities resolve their chosen selectors against it.
  if (item.targetId) card.boundTargetId = item.targetId;
  if (item.hostTargetId) card.boundHostTargetId = item.hostTargetId;
  const ctx: EffectContext = {
    state,
    playerId: item.controller,
    resolvedController: item.controller,
    sourceId: item.cardId,
    answeredPlayInitialCost: item.answeredPlayInitialCost,
    drawnAtPlay: item.drawnAtPlay,
    playCostTotal: item.playCostTotal,
    paidResourceIds: item.paidResourceIds,
    paidResourceColors: item.paidResourceColors,
    playedFrom: item.playedFrom,
    answeredStandbyId: item.answeredStandbyId,
    answeredTargets: item.answeredTargets,
    sourceObjectVersion: item.sourceObjectVersion,
    targetObjectVersions: item.targetObjectVersions,
    targetObjectVersionsByIndex: item.targetObjectVersionsByIndex,
    targetId: item.targetId,
    hostTargetId: item.hostTargetId,
    declaredTargetIds: item.declaredTargetIds,
    selectedCardIds: item.selectedCardIds,
    xValue: item.xValue,
  };

  if (
    item.returnInsteadOfEntering &&
    !effectiveKeywords(state, card.instanceId).includes("irrefutable")
  ) {
    moveCardToZone(state, card.instanceId, "hand");
    logMove(state, {
      type: "effect.replaceEntry",
      message: `${definition.name} returns to its owner's hand instead of entering play.`,
      public: true,
    });
    return;
  }
  if (
    item.sendInsteadOfEntering &&
    !effectiveKeywords(state, card.instanceId).includes("irrefutable")
  ) {
    moveCardToZone(state, card.instanceId, "oblivion", item.controller, "send");
    logMove(state, {
      type: "effect.replaceEntry",
      message: `${definition.name} is sent to Oblivion instead of entering play.`,
      public: true,
    });
    return;
  }
  if (item.trapActivation && "ambush" in definition && definition.ambush) {
    executeEffects(
      [...(item.effects ?? definition.ambush.effects), { type: "finishAmbushResolution" }],
      ctx,
    );
    if (card.zone !== "accessory" && isInPlayZone(card))
      fireTriggers(
        state,
        { event: "enterPlay", sourceId: card.instanceId, fromZone: "accessory" },
        ctx,
      );
    fireTriggers(
      state,
      { event: "trapResolved", sourceId: card.instanceId, eventCardId: card.instanceId },
      ctx,
    );
  } else if (definition.cardType === "clash") {
    card.zone = "clash";
    card.ready = !item.enterEngaged;
    card.faceDown = false;
    card.enteredPlayOnTurn = state.turnNumber;
    state.clashEnteredThisTurn[card.controller] += 1;
    if (item.trapActivation)
      executeEffects(
        [...(definition.ambushCost?.onEntry ?? []), { type: "finishAmbushResolution" }],
        ctx,
      );
    fireTriggers(
      state,
      {
        event: "enterPlay",
        sourceId: card.instanceId,
        fromZone: item.playedFrom ?? "hand",
        enteredByAmbush: item.trapActivation,
        negateEnterEffects: item.negateEnterEffects,
      },
      ctx,
    );
  } else if (definition.cardType === "clashground") {
    const replacedOpposingClashground = Object.values(state.cards).some(
      (active) => active.zone === "clashground" && active.controller !== card.controller,
    );
    // Rule 405.2 - playing a Clashground sends all active Clashgrounds to Oblivion.
    for (const active of Object.values(state.cards)) {
      if (active.zone === "clashground") moveCardToZone(state, active.instanceId, "oblivion");
    }
    card.zone = "clashground";
    card.ready = true;
    card.faceDown = false;
    fireTriggers(
      state,
      {
        event: "enterPlay",
        replacedOpposingClashground,
        sourceId: card.instanceId,
        fromZone: item.playedFrom ?? "hand",
        negateEnterEffects: item.negateEnterEffects,
      },
      ctx,
    );
  } else if (definition.cardType === "accessory" && definition.subtype !== "trap") {
    // Weapons, Relics, and Contender Weapons enter the Accessory Zone ready (305.4, 309.4, 310.4).
    card.zone = "accessory";
    card.ready = true;
    card.faceDown = false;
    if (item.enterWithCounter)
      executeEffects(
        [
          {
            type: "addCounters",
            target: { type: "source" },
            counter: item.enterWithCounter,
            amount: 1,
          },
        ],
        ctx,
      );
    // Rule 603 - Accessories with printed Trigger - Enter fire on entry.
    fireTriggers(
      state,
      {
        event: "enterPlay",
        sourceId: card.instanceId,
        fromZone: item.playedFrom ?? "hand",
        negateEnterEffects: item.negateEnterEffects,
      },
      ctx,
    );
  } else if (definition.cardType === "action") {
    const effects =
      item.effects ??
      (definition.modes
        ? (definition.modes[item.modeIndex ?? -1]?.effects ?? [])
        : definition.effects);
    executeEffects([...effects, { type: "finishActionResolution" }], ctx);
  } else if (definition.cardType === "accessory" && definition.subtype === "trap") {
    const effects =
      item.effects ??
      (definition.modes
        ? (definition.modes[item.modeIndex ?? -1]?.effects ?? [])
        : definition.effects);
    executeEffects([...effects, { type: "finishTrapResolution" }], ctx);
  }
  if (isInPlayZone(card)) {
    // 603.6b, 114.1d: queue Enter effects for the controller's trigger priority.
    for (const delayed of item.afterEnter ?? []) {
      state.pendingTriggers.push({
        id: `trigger-${state.nextStandbyNumber++}`,
        controller: delayed.context.playerId,
        sourceId: delayed.context.sourceId,
        targetId: card.instanceId,
        text: "Resolve the delayed effect on the entering card.",
        ability: {
          kind: "triggered",
          text: "When that card enters play",
          trigger: { event: "enterPlay" },
          effects: delayed.effects,
        },
        context: {
          ...delayed.context,
          targetId: card.instanceId,
          eventCardId: card.instanceId,
          eventCardObjectVersion: card.objectVersion ?? 0,
          // 603.6: do not follow the entering object through a later zone change.
          targetObjectVersions: {
            ...delayed.context.targetObjectVersions,
            [card.instanceId]: card.objectVersion ?? 0,
          },
        },
      });
    }
  }
}

/** 601.1g: playing is the declaration, even when its Standby object is later negated. */
function recordCardPlayed(state: MatchState, cardId: string, playerId: PlayerId): void {
  const definition = getDefinition(state, cardId);
  const named = state.cardsPlayedByNameThisTurn[playerId];
  const name = definition.name.toLowerCase();
  const grants = state.namedManifestThisTurn?.[playerId];
  if (grants && state.namedManifestThisTurn)
    state.namedManifestThisTurn[playerId] = grants.filter((entry) => entry !== name);
  named[name] = (named[name] ?? 0) + 1;
  if (definition.cardType === "clash") {
    const plays = (state.firstClashPlays ??= {});
    const first = (plays[playerId] ??= {});
    const entry = { id: cardId, version: state.cards[cardId].objectVersion ?? 0 };
    first.all ??= entry;
    if (definition.colors.length > 1 && matchesAffiliation(definition, ["alpha", "harbinger"]))
      first.multicolorAlphaOrHarbinger ??= entry;
  }
  const counts = state.cardsPlayedThisTurn[playerId];
  counts[definition.cardType] = (counts[definition.cardType] ?? 0) + 1;
  if (definition.cardType === "action" || definition.cardType === "accessory") {
    const subtypes = state.cardsPlayedBySubtypeThisTurn[playerId];
    subtypes[definition.subtype] = (subtypes[definition.subtype] ?? 0) + 1;
  }
  let firstBasicActionThisTurn = false;
  if (definition.cardType === "action" && definition.subtype === "basic") {
    firstBasicActionThisTurn = state.basicActionsPlayedThisTurn[playerId] === 0;
    state.basicActionsPlayedThisTurn[playerId] += 1;
  }
  fireTriggers(
    state,
    {
      event: "cardPlayed",
      sourceId: cardId,
      eventCardId: cardId,
      cardType: definition.cardType,
      firstBasicActionThisTurn,
      firstActionThisTurn: definition.cardType === "action" && counts.action === 1,
      firstNonClashThisTurn:
        definition.cardType !== "clash" &&
        Object.entries(counts).reduce(
          (sum, [type, count]) => (type === "clash" ? sum : sum + count),
          0,
        ) === 1,
      declaredPhase: state.phase.name,
    },
    {
      state,
      playerId,
      sourceId: cardId,
      playedFrom: state.standby.find((item) => item.cardId === cardId)?.playedFrom,
    },
  );
}

function responseKindFor(
  state: MatchState,
  nextTop: StandbyItem | undefined,
): "counter-play" | "counter-trap" {
  if (nextTop?.trapActivation) return "counter-trap";
  if (nextTop?.cardId) {
    const definition = getDefinition(state, nextTop.cardId);
    if (definition.cardType === "accessory" && definition.subtype === "trap") return "counter-trap";
  }
  return "counter-play";
}

function answeredPlayInitialCost(state: MatchState): number {
  const item = state.standby.at(-1);
  const cardId = item?.cardId;
  const definition = cardId ? getDefinition(state, cardId) : undefined;
  // 107.3a: X in the answered object's cost has its declared value while in Standby.
  return definition && "cost" in definition
    ? definition.cost.total + (definition.cost.x ? (item?.xValue ?? 0) : 0)
    : 0;
}

function closeOrFlipWindow(state: MatchState, resolvedObject = false): void {
  if (state.phase.name === "complete") {
    state.responseWindow = null;
    return;
  }
  if (state.standby.at(-1)?.isNonCounterActivation) {
    state.responseWindow = null;
    return;
  }
  if (state.standby.length > 0) {
    state.responseWindow = {
      openFor: opponentOf(state.standby[state.standby.length - 1].controller),
      kind: responseKindFor(state, state.standby[state.standby.length - 1]),
    };
    return;
  }
  if (resolvedObject && state.clash?.step === "counter") {
    // 504.2b: resolving an effect returns priority to the defender for another counter.
    state.responseWindow = { openFor: opponentOf(state.activePlayer), kind: "counter-attack" };
    return;
  }
  state.responseWindow = null;
  advanceClashAfterWindow(state);
}

function finishTurn(state: MatchState): void {
  state.sharedDamageBarriers = [];
  for (const card of Object.values(state.cards)) {
    card.temporaryMods = card.temporaryMods.filter(
      (mod) => mod.expires !== "endOfTurn" && mod.expires !== "endOfNextClashThisTurn",
    );
    card.phaseDamage = card.retainedPhaseDamage ?? 0;
    delete card.turnPhaseDamage;
    delete card.phaseDamageWithBothDurations;
    restorePrintedFace(card);
    for (const layer of card.controlUntilLeave ?? []) {
      if (layer.priorBeforeEndOfTurn === undefined) continue;
      layer.prior = layer.priorBeforeEndOfTurn;
      delete layer.priorBeforeEndOfTurn;
    }
    if (card.controllerBeforeEndOfTurn !== undefined) {
      card.controller = card.controllerBeforeEndOfTurn;
      card.controllerBeforeEndOfTurn = undefined;
      logMove(state, {
        type: "effect.controlExpired",
        message: `${getDefinition(state, card.instanceId).name}'s temporary control effect ends.`,
        public: true,
      });
    }
  }
  beginTurn(state, state.extraTurns.shift() ?? opponentOf(state.activePlayer));
  checkStateBasedActions(state);
}

/** Quote the native final payment without changing the caller's state. */
export function previewResourceCost(
  state: MatchState,
  command: AcCommand,
): ReturnType<typeof resourceCostForPayment> | undefined {
  if (isAcJudgeCommand(command) || !("playerId" in command)) return undefined;
  const cost = applyCommandInternal(structuredClone(state), command, false, true).resourceCost;
  return cost ? resourceCostForPayment(state, command.playerId, cost) : undefined;
}

/** Legal cards for an activated ability's send cost (602.2b). */
export function activationSendCostCandidates(
  state: MatchState,
  playerId: PlayerId,
  sourceId: string,
  target: AcTarget,
): string[] {
  return resolveEffectTargets(state, target, { state, playerId, sourceId }).filter(
    (id) =>
      canSendToOblivion(state, id) &&
      state.cards[id].controller === playerId &&
      isInPlayZone(state.cards[id]) &&
      getDefinition(state, id).cardType !== "contender",
  );
}

export function applyCommand(state: MatchState, command: AcCommand): CommandResult {
  // Snapshots created before these mechanics have no queued extra turn or Manifest payment.
  state.extraTurns ??= [];
  state.manifestedThisTurn ??= { "player-one": false, "player-two": false };
  if (isAcJudgeCommand(command)) {
    return applyAcJudgeCommand(state, command);
  }
  if (command.type === "resolveChoice" && command.deckOrder !== undefined) {
    const groups = command.deckOrder;
    const choice = state.pendingChoices.find((entry) => entry.id === command.choiceId);
    const options = deckOrderOptions(choice);
    if (!options.length || choice?.playerId !== command.playerId)
      return fail(state, "That deck ordering choice is not available to you.");
    const candidates = new Set(options.map((option) => option.cardId));
    const ids = [...(groups.top ?? []), ...(groups.bottom ?? [])];
    if (
      Object.keys(groups).some((key) => key !== "top" && key !== "bottom") ||
      ids.length !== candidates.size ||
      new Set(ids).size !== ids.length ||
      ids.some((id) => !candidates.has(id)) ||
      Object.entries(groups).some(([destination, cards]) =>
        cards.some(
          (cardId) =>
            !options.some(
              (option) => option.cardId === cardId && option.destination === destination,
            ),
        ),
      )
    )
      return fail(state, "Place each permitted card once in a permitted deck group.");
    // Apply the existing native choices on a copy. A failed batch changes nothing.
    let next = structuredClone(state);
    let choiceId = command.choiceId;
    for (const destination of ["top", "bottom"] as const) {
      for (const cardId of groups[destination] ?? []) {
        const pending = next.pendingChoices.find((entry) => entry.id === choiceId);
        const option = deckOrderOptions(pending).find(
          (entry) => entry.cardId === cardId && entry.destination === destination,
        );
        if (!option) return fail(state, "That deck placement is no longer available.");
        const result = applyCommandInternal(next, {
          type: "resolveChoice",
          playerId: command.playerId,
          choiceId,
          optionId: option.optionId,
        });
        if (!result.success) return fail(state, result.error ?? "Deck order rejected.");
        next = result.state;
        choiceId =
          next.pendingChoices.find(
            (entry) => entry.playerId === command.playerId && deckOrderOptions(entry).length,
          )?.id ?? "";
      }
    }
    return ok(next);
  }
  return applyCommandInternal(state, command);
}

function applyCommandInternal(
  state: MatchState,
  command: Exclude<AcCommand, import("./judge.ts").AcJudgeCommand>,
  effectPlay = false,
  previewPayment = false,
): CommandResult {
  if (
    (command.type === "playCard" || command.type === "respond") &&
    command.declinedConditionalDiscounts !== undefined
  ) {
    const source = state.cards[command.cardId];
    const definition = source ? getDefinition(state, command.cardId) : undefined;
    const discount =
      definition && "selfCostReduction" in definition ? definition.selfCostReduction : undefined;
    const indices = command.declinedConditionalDiscounts;
    if (
      !discount?.optional ||
      new Set(indices).size !== indices.length ||
      indices.some(
        (index) =>
          !Number.isInteger(index) || index < 0 || index >= (discount.conditionalPips?.length ?? 0),
      )
    )
      return fail(state, "Declare valid independent optional discount indices.");
  }
  const resolving =
    command.type === "resolveChoice"
      ? state.pendingChoices.find((choice) => choice.id === command.choiceId)
      : undefined;
  const oldChoiceIds = new Set(state.pendingChoices.map((choice) => choice.id));
  const permission =
    command.type === "playCard" || command.type === "respond"
      ? playPermission(state, command.cardId, command.playerId)
      : undefined;
  if (command.type === "playCard" || command.type === "respond") {
    const error = manifestError(state, command);
    const proposed = state.cards[command.cardId] && getDefinition(state, command.cardId);
    if (
      command.substitutePips !== undefined &&
      (!Array.isArray(command.substitutePips) ||
        proposed?.cardType !== "clash" ||
        !command.substitutePips.length)
    )
      return fail(state, "Only a Clash card can substitute specific resource costs.");
    if (
      proposed &&
      (command.type === "playCard" || proposed.cardType === "action") &&
      state.forbiddenPlayNames?.[command.playerId]?.includes(
        constructedName(proposed.name).toLowerCase(),
      )
    )
      return fail(state, "A card effect prevents playing that name this turn.");

    if (command.manifest && command.alternateCostCardIds?.length)
      return fail(state, "Declare only one alternate cost.");
    if (error) return fail(state, error);
    if (permission && command.manifest)
      return fail(state, "This play permission requires paying the resource cost.");
  }
  if (
    permission &&
    (command.type === "playCard" || command.type === "respond") &&
    command.alternateCostCardIds?.length
  )
    return fail(state, "This play permission requires paying the resource cost.");
  const proposal = permission ? state.cards[permission.cardId] : undefined;
  const originalController = proposal?.controller;
  // Evaluate the proposal under the prospective controller; failed declarations restore it.
  if (proposal && permission) proposal.controller = permission.playerId;
  const result = handleCommand(state, command, effectPlay, previewPayment);
  if (previewPayment) return result;
  if (!result.success && proposal && originalController) proposal.controller = originalController;
  if (result.success && permission && proposal) {
    state.playPermissions = state.playPermissions.filter((entry) => entry !== permission);
    if (permission.resourceUse) {
      state.oncePerTurnUsed[permission.resourceUse.key] = true;
      executeEffects(
        [
          {
            type: "selectCards",
            target: {
              type: "card",
              zones: ["hand"],
              controller: "friendly",
              canEnterOwnerResource: true,
            },
            moveRequirement: "resource",
            min: 1,
            max: 1,
            prompt: "Put a card from hand into your Resource Zone",
            then: [{ type: "putIntoOwnerResource", target: { type: "selected" } }],
          },
        ],
        { state, playerId: permission.playerId, sourceId: permission.resourceUse.sourceId },
      );
    }
    if (permission.banishOnLeave && proposal.zone === "standby")
      proposal.temporaryMods.push({ banishOnLeave: true, expires: "permanent" });
    if (permission.banishOnResolution && proposal.zone === "standby")
      proposal.temporaryMods.push({ banishOnResolution: true, expires: "permanent" });
  }
  if (result.success) {
    const continuations = resolving?.continuations ?? [];
    for (let index = 0; index < continuations.length; index++) {
      let nested = -1;
      for (let choiceIndex = state.pendingChoices.length - 1; choiceIndex >= 0; choiceIndex--) {
        if (!oldChoiceIds.has(state.pendingChoices[choiceIndex].id)) {
          nested = choiceIndex;
          break;
        }
      }
      if (nested >= 0) {
        const choice = state.pendingChoices[nested];
        state.pendingChoices[nested] = {
          ...choice,
          continuations: [...(choice.continuations ?? []), ...continuations.slice(index)],
        };
        break;
      }
      const continuation = continuations[index];
      executeEffects(continuation.effects, { ...continuation.context, state });
    }
    // Rule 603 - queued triggered abilities resolve at the command boundary.
    drainPendingTriggers(state);
    checkStateBasedActions(state);
    // 602.2/603.3: payment triggers resolve above an ordinary activation.
    // Neither ordinary activations nor Action copies create a Counter - Play window.
    while (
      (state.standby.at(-1)?.isActionCopy || state.standby.at(-1)?.isNonCounterActivation) &&
      state.phase.name !== "complete" &&
      !state.pendingChoices.length &&
      !state.pendingTriggers.length
    ) {
      const wasCopy = state.standby.at(-1)?.isActionCopy;
      resolveTopStandby(state);
      drainPendingTriggers(state);
      checkStateBasedActions(state);
      if (wasCopy) closeOrFlipWindow(state);
    }
    if (
      state.clash?.damageResolution &&
      !state.clash.damageResolution.completed &&
      !state.pendingChoices.length &&
      !state.pendingTriggers.length
    ) {
      resolveClashDamage(state);
      drainPendingTriggers(state);
      checkStateBasedActions(state);
    }
    // Rule 504.3: choices and trigger costs can remove the attacker too.
    if (
      state.pendingChoices.length === 0 &&
      state.pendingTriggers.length === 0 &&
      state.standby.length === 0
    )
      checkClashIntegrity(state);
    // Integrity cleanup can send Necrotic survivors out of play.
    drainPendingTriggers(state);
    // C4/C5 end only after the declared buff and all responses/choices resolve.
    const buffClash = state.clash;
    if (
      buffClash &&
      !state.responseWindow &&
      !state.standby.length &&
      !state.pendingChoices.length &&
      !state.pendingTriggers.length
    ) {
      if (buffClash.step === "attackerBuff" && buffClash.attackerBuffPlayed)
        buffClash.step = "defenderBuff";
      else if (buffClash.step === "defenderBuff" && buffClash.defenderBuffPlayed) {
        buffClash.step = "beforeDamage";
        buffClash.attackerPassedBeforeDamage = false;
      }
    }
    if (
      state.clash?.step === "damage" &&
      state.pendingChoices.length === 0 &&
      state.pendingTriggers.length === 0 &&
      state.pendingBanished.length === 0 &&
      state.pendingDefeats.length === 0 &&
      state.standby.length === 0
    ) {
      endClash(state);
      // 704.11e: after-Clash sends resolve their triggers before another action.
      drainPendingTriggers(state);
    }
    if (
      state.phase.name === "endOfTurn" &&
      !state.responseWindow &&
      state.standby.length === 0 &&
      state.pendingChoices.length === 0 &&
      state.pendingTriggers.length === 0 &&
      state.pendingBanished.length === 0
    )
      finishTurn(state);
    if (
      state.pendingTurnStart &&
      state.phase.name === "expansion" &&
      state.pendingChoices.length === 0 &&
      state.pendingTriggers.length === 0 &&
      state.pendingBanished.length === 0
    ) {
      finishTurnStart(state);
      drainPendingTriggers(state);
    }
    if (
      state.pendingDrawStep &&
      state.phase.name === "expansion" &&
      state.standby.length === 0 &&
      state.pendingChoices.length === 0 &&
      state.pendingTriggers.length === 0 &&
      state.pendingBanished.length === 0 &&
      state.pendingDefeats.length === 0
    )
      startDrawStep(state);
    if (
      state.pendingExpansionDraw &&
      state.phase.name === "expansion" &&
      state.pendingChoices.length === 0 &&
      state.pendingTriggers.length === 0 &&
      state.pendingBanished.length === 0
    ) {
      finishExpansionDraw(state);
      drainPendingTriggers(state);
    }
    if (state.openingQueue) continueOpeningHands(state);
  }
  return result;
}

function handleCommand(
  state: MatchState,
  command: Exclude<AcCommand, import("./judge.ts").AcJudgeCommand>,
  effectPlay = false,
  previewPayment = false,
): CommandResult {
  const early = guardCommand(state, command);
  if (early) return fail(state, early);
  if (
    (command.type === "playCard" || command.type === "respond") &&
    command.declineSelfCostReduction
  ) {
    const card = state.cards[command.cardId];
    const definition = card ? getDefinition(state, command.cardId) : undefined;
    if (
      !definition ||
      !("selfCostReduction" in definition) ||
      !definition.selfCostReduction?.optional
    )
      return fail(state, "That card has no optional self cost reduction to decline.");
  }

  if (
    (command.type === "playCard" || command.type === "respond") &&
    command.selfCostReductionCount !== undefined
  ) {
    const count = command.selfCostReductionCount;
    const limit = optionalSelfCostReductionCountLimit(state, command.playerId, command.cardId);
    if (
      limit === undefined ||
      !Number.isSafeInteger(count) ||
      count < 0 ||
      count > limit ||
      command.declineSelfCostReduction
    )
      return fail(
        state,
        "Declare an eligible optional reduction count without declining the same discount.",
      );
  }

  switch (command.type) {
    case "startGame": {
      if (state.phase.name !== "setup") return fail(state, "The game has already started.");
      if (!state.mulligansResolved)
        return fail(
          state,
          "Complete mulligan declarations and selections before starting (rule 103.5).",
        );
      // Restored setup states also use the required face. This is setup,
      // not a flip event; do not place face-change triggers on Standby.
      const startingFaces = (["player-one", "player-two"] as const).map((playerId) => {
        const card = state.cards[state.players[playerId].contenderId];
        return {
          card,
          definition: startingContenderDefinition(state.definitions, card.definitionId),
        };
      });
      for (const { card, definition } of startingFaces) card.definitionId = definition.id;
      beginTurn(state, state.activePlayer);
      return ok(state);
    }

    case "declareMulligan": {
      if (state.phase.name !== "setup")
        return fail(state, "Mulligans happen before the game starts.");
      if (state.mulliganDeclarations[command.playerId] !== undefined)
        return fail(state, "Only one mulligan declaration is permitted (rule 103.5).");
      const order = [state.activePlayer, opponentOf(state.activePlayer)];
      const next = order.find((playerId) => state.mulliganDeclarations[playerId] === undefined);
      if (next !== command.playerId)
        return fail(state, "Declare mulligans in starting-player order (rule 103.5).");
      state.mulliganDeclarations[command.playerId] = command.take;
      logMove(state, {
        playerId: command.playerId,
        type: "framework.mulliganDeclaration",
        public: true,
        message: `${state.players[command.playerId].name} ${command.take ? "declares a mulligan" : "keeps their opening hand"}.`,
      });
      if (order.every((playerId) => state.mulliganDeclarations[playerId] === false))
        state.mulligansResolved = true;
      return ok(state);
    }

    case "mulligan": {
      if (state.phase.name !== "setup")
        return fail(state, "Mulligans happen before the game starts.");
      if (
        state.players[command.playerId].hasMulliganed ||
        state.mulliganSelections[command.playerId] !== undefined
      )
        return fail(state, "Only one mulligan is permitted (rule 103.5).");
      const order = [state.activePlayer, opponentOf(state.activePlayer)];
      if (order.some((playerId) => state.mulliganDeclarations[playerId] === undefined))
        return fail(
          state,
          "Both players must declare before selecting mulligan cards (rule 103.5).",
        );
      if (state.mulliganDeclarations[command.playerId] !== true)
        return fail(state, "This player chose to keep their opening hand.");
      if (new Set(command.cardIds).size !== command.cardIds.length)
        return fail(state, "Select each mulligan card only once.");
      if (command.cardIds.some((id) => !inHand(state, id, command.playerId)))
        return fail(state, "Select only cards in your opening hand.");
      state.mulliganSelections[command.playerId] = [...command.cardIds];
      const taking = order.filter((playerId) => state.mulliganDeclarations[playerId] === true);
      if (taking.some((playerId) => state.mulliganSelections[playerId] === undefined))
        return ok(state);
      // All selections are locked before any replacement. Return both batches before drawing.
      for (const playerId of taking) {
        const selected = state.mulliganSelections[playerId] ?? [];
        for (const id of selected) {
          moveCardToZone(state, id, "deck");
          state.deckOrder[playerId].push(id);
        }
        shuffleInPlace(state, state.deckOrder[playerId]);
        state.players[playerId].hasMulliganed = true;
      }
      state.mulligansResolved = true;
      for (const playerId of taking) {
        drawCards(state, playerId, state.mulliganSelections[playerId]?.length ?? 0);
        logMove(state, {
          playerId,
          type: "framework.mulligan",
          message: `${state.players[playerId].name} takes a mulligan.`,
          public: true,
        });
      }
      // Selections contain old private hand identities; discard them once replacement is complete.
      state.mulliganSelections = {};
      return ok(state);
    }

    case "deployResource": {
      if (state.phase.name !== "expansion" || state.phase.step !== "resource") {
        return fail(state, "Resources can only be deployed during the Resource Step.");
      }
      if (command.playerId !== state.activePlayer) return fail(state, "It is not your turn.");
      if (!inHand(state, command.cardId, command.playerId)) {
        return fail(state, "You can only deploy a card from your hand.");
      }
      const definition = getDefinition(state, command.cardId);
      // Rule 704.19c - Bound limits one copy per name in the Resource Zone.
      if (boundResourceConflict(state, command.cardId, command.playerId)) {
        return fail(
          state,
          `Only one copy of "${definition.name}" can be in your Resource Zone (Bound).`,
        );
      }
      // Rule 704.25d - a card with Rivaled cannot be put into the Resource Zone.
      if ("keywords" in definition && definition.keywords?.includes("rivaled")) {
        return fail(
          state,
          `Cards with Rivaled can't be put into your Resource Zone (rule 704.25d).`,
        );
      }
      moveCardToZone(state, command.cardId, "resource");
      logMove(state, {
        playerId: command.playerId,
        type: "framework.resource",
        message: `${state.players[command.playerId].name} deploys a resource.`,
        public: false,
      });
      state.phase = { name: "primary" };
      return ok(state);
    }

    case "playCard": {
      if (!state.cards[command.cardId]) return fail(state, `Unknown card: ${command.cardId}`);
      const definition = getDefinition(state, command.cardId);
      if (
        definition.cardType === "clashground" &&
        activeStaticAbilities(state).some(
          (view) =>
            view.source.controller !== command.playerId &&
            view.ability.restrictCheaperEnemyClashgrounds,
        )
      ) {
        const active = Object.values(state.cards).find((card) => card.zone === "clashground");
        const ground = active && getDefinition(state, active.instanceId);
        if (ground?.cardType === "clashground" && definition.cost.total < ground.cost.total)
          return fail(state, "The opposing effect forbids a cheaper Clashground.");
      }
      if (definition.cardType === "clashground" && state.clashgroundPlaysForbidden)
        return fail(state, "Players cannot play Clashgrounds for the rest of the game.");
      if (
        definition.cardType === "clashground" &&
        state.clashgroundPlayLocks.some((lock) => lock.playerIds.includes(command.playerId))
      )
        return fail(state, "A card effect prevents you from playing Clashgrounds.");
      // A printed play gate ("You may only play this card if the Portal is
      // open") refuses the play while its condition fails.
      const playGate =
        definition.cardType === "clash" ||
        definition.cardType === "clashground" ||
        definition.cardType === "action"
          ? definition.playCondition
          : undefined;
      if (playGate && !conditionMet(state, playGate.condition, state.cards[command.cardId])) {
        return fail(state, playGate.text);
      }
      // Rule 115.6 - a replay card plays from its owner's Oblivion as though
      // it were in their hand while its condition holds.
      const replayCard = state.cards[command.cardId];
      const voidPermission = voidReplayPermission(state, command.playerId);
      const replayingVoid = !!voidPermission?.cardIds.includes(command.cardId);
      const replaying = !inHand(state, command.cardId, command.playerId);
      if (replaying && !replayingVoid && !playPermission(state, command.cardId, command.playerId)) {
        const replay = definition.cardType === "clash" ? definition.replay : undefined;
        if (
          !replay ||
          !replayCard ||
          replayCard.owner !== command.playerId ||
          replayCard.zone !== "oblivion"
        )
          return fail(state, "You can only play cards from your hand.");
        if (replay.condition && !conditionMet(state, replay.condition, replayCard))
          return fail(state, "That card's replay condition isn't currently met.");
      }
      if (
        replayingVoid &&
        (state.phase.name !== "primary" || state.activePlayer !== command.playerId)
      )
        return fail(state, "Void replay is an Action during your Primary Phase.");

      if (definition.cardType === "action" && definition.subtype === "clash-buff") {
        return playClashBuff(
          state,
          command.playerId,
          command.cardId,
          command.targetId,
          command.xValue,
          command.targetIds,
          command.modeIndex,
          command.modeIndices,
          command.sendCostCardIds,
          command.declineSelfCostReduction,
          command.discardCostIds,
          command.resourcePayment,
          previewPayment,
          command.declinedConditionalDiscounts,
          command.selfCostReductionCount,
          command.manifest,
          command.manifestCardIds,
          command.manifestIndex,
          command.declineZeroCost,
        );
      }

      // 308.3: C6 effect priority does not replace a Quick's response tag.
      if (definition.cardType === "action" && definition.subtype === "quick")
        return fail(state, "Quick Actions can only be played in response (rule 308.3).");
      if (!effectPlay && state.phase.name !== "primary")
        return fail(state, "Cards can only be played during your Primary Phase.");
      if (!effectPlay && command.playerId !== state.activePlayer)
        return fail(state, "It is not your turn.");
      if (definition.cardType === "accessory" && definition.subtype === "trap") {
        return fail(state, "Traps are set, not played (rule 304.3).");
      }
      if (
        definition.cardType === "accessory" &&
        definition.onlyEnterFromHand &&
        state.cards[command.cardId].zone !== "hand"
      )
        return fail(state, "This card may only enter play when played from hand.");
      const nameError = nameRestrictionError(state, definition.id, command.playerId);
      if (nameError) return fail(state, nameError);
      // Static play limits ("Players may only play one Clash card per turn").
      for (const view of activeStaticAbilities(state)) {
        const limit = view.ability.playLimit;
        if (
          !limit ||
          (limit.controller === "friendly" && view.source.controller !== command.playerId)
        )
          continue;
        if (limit.cardTypes && !limit.cardTypes.includes(definition.cardType)) continue;
        if (limit.names && !limitNamesMatch(limit.names, definition.name)) continue;
        const played = playLimitCount(state, command.playerId, definition.cardType, limit.names);
        if (played >= limit.amount) {
          return fail(
            state,
            `A play limit prevents playing another ${definition.cardType} card this turn.`,
          );
        }
      }
      let cost = declaredCost(definition, command.xValue);
      if (typeof cost === "string") return fail(state, cost);
      cost = permittedBaseCost(state, command.cardId, command.playerId, cost);
      // Rule 601.1f - declaring the alternate cost's payment replaces the
      // resource cost (including pips) entirely.
      if (command.manifest) cost = { total: 0 };
      const alternate = alternatePaymentPlan(
        state,
        definition,
        command.playerId,
        command.alternateCostCardIds,
      );
      if (typeof alternate === "string") return fail(state, alternate);
      const free = zeroCostPayment(
        state,
        command.playerId,
        definition,
        command.declineZeroCost,
        command.xValue,
        Boolean(alternate.length || command.manifest),
      );
      if (typeof free === "string") return fail(state, free);
      if (alternate.length || free) cost = { total: 0 };
      // Rule 601.1f: the resource or alternative cost, plus increases,
      // minus reductions. Non-resource alternatives still pay increases.
      cost = applyPlayCostIncreases(state, cost, command.cardId);
      cost = applyPlayCostReductions(state, cost, definition, command.playerId, command.cardId);
      cost = applySelfCostReduction(
        state,
        cost,
        definition,
        command.playerId,
        command.cardId,
        command.declineSelfCostReduction,
        command.declinedConditionalDiscounts,
        command.selfCostReductionCount,
      );
      // 601.1c: an Action declares targets before payment. A permanent
      // declares its Enter targets only after it enters (603.3d).
      const mode = declaredMode(
        state,
        definition,
        command.cardId,
        command.modeIndex,
        command.modeIndices,
      );
      if (typeof mode === "string") return fail(state, mode);
      const chosenError =
        definition.cardType === "action"
          ? chosenTargetsError(
              state,
              mode.effects,
              command.playerId,
              command.cardId,
              command.targetId,
              command.targetIds,
              command.xValue,
            )
          : null;
      if (chosenError) return fail(state, chosenError);
      const declaredTargets = declaredTargetsFor(
        state,
        definition,
        command.playerId,
        command.cardId,
        command.targetId,
        command.targetIds,
        command.xValue,
      );
      if (typeof declaredTargets === "string") return fail(state, declaredTargets);
      const declaredVersions = targetObjectVersions(state, [
        ...(command.targetId ? [command.targetId] : []),
        ...(command.targetIds ?? []),
        ...(declaredTargets ?? []),
      ]);
      const discardIds = command.discardCostIds ?? [];
      if (
        !discardPlayCostValid(state, definition, discardIds, definition.additionalDiscard ?? 0) ||
        new Set(discardIds).size !== discardIds.length ||
        discardIds.some((id) => id === command.cardId || !inHand(state, id, command.playerId))
      )
        return fail(state, "Declare the cards to discard as the additional play cost.");
      const sendCostIds = command.sendCostCardIds ?? [];
      const sendError = additionalSendError(
        state,
        definition,
        command.playerId,
        command.cardId,
        sendCostIds,
      );
      if (sendError) return fail(state, sendError);
      cost = applyDiscardPlayDiscount(cost, definition, discardIds.length);
      const costSacrificeIds = command.costReductionSacrificeIds ?? [];
      const sacrificeCost = applySacrificeCostReduction(
        state,
        cost,
        definition,
        command.playerId,
        command.cardId,
        costSacrificeIds,
      );
      if (typeof sacrificeCost === "string") return fail(state, sacrificeCost);
      cost = sacrificeCost;
      cost = permittedPaymentCost(state, command.cardId, command.playerId, cost);
      const substituted = substitutedCost(state, command.playerId, cost, command.substitutePips);
      if (typeof substituted === "string") return fail(state, substituted);
      cost = substituted;
      cost = applyTargetingCost(
        state,
        command.playerId,
        cost,
        mode.effects,
        declaredTargets,
        command.targetId,
        command.targetIds,
      );
      if (definition.cardType === "action" && definition.distinctColorPayment)
        cost = { ...cost, distinctColors: true };
      if (previewPayment) return { success: true, state, resourceCost: cost };
      if (!cost.distinctColors && !canPayCost(state, command.playerId, cost)) {
        return fail(state, "You don't have enough ready resources to pay the cost.");
      }
      const payment = payCostWithColors(
        state,
        command.playerId,
        cost,
        command.resourcePayment,
        command.cardId,
      );
      if (typeof payment === "string") return fail(state, payment);
      consumePipSubstitution(state, command.playerId, definition, command.substitutePips?.length);
      if (command.manifest)
        payManifest(
          state,
          command.playerId,
          command.cardId,
          command.manifestCardIds,
          command.manifestIndex,
        );
      consumeNextReduction(state, definition, command.playerId, "play");
      payAdditionalSend(state, command.playerId, sendCostIds);
      payAdditionalSend(state, command.playerId, costSacrificeIds);
      executeEffects([{ type: "discardSelected" }], {
        state,
        playerId: command.playerId,
        sourceId: command.cardId,
        selectedCardIds: discardIds,
      });
      payAlternateCards(state, command.playerId, alternate);
      if (replayingVoid && voidPermission && definition.cardType !== "contender") {
        state.oncePerTurnUsed[voidPermission.onceKey] = true;
        executeEffects(
          [
            {
              type: "loseHealth",
              controller: "friendly",
              amount: Object.values(definition.cost.pips ?? {}).reduce((sum, pip) => sum + pip, 0),
            },
          ],
          { state, playerId: command.playerId, sourceId: command.cardId },
        );
      }
      const playedFrom = state.cards[command.cardId].zone;
      if (playedFrom === "accessory") state.cards[command.cardId].faceDown = false;
      moveCardToZone(state, command.cardId, "standby");
      enterStandby(state, {
        id: `standby-${state.nextStandbyNumber++}`,
        controller: command.playerId,
        cardId: command.cardId,
        drawnAtPlay: state.drawnThisTurn[command.playerId],
        playCostTotal: cost.total,
        paidResourceIds: payment.ids,
        paidResourceColors: payment.colors,
        sourceObjectVersion: state.cards[command.cardId].objectVersion ?? 0,
        targetObjectVersions: declaredVersions,
        playedFrom,
        modeIndex: command.modeIndex,
        modeIndices: command.modeIndices,
        ...(command.modeIndices ? { effects: mode.effects } : {}),
        targetId: command.targetId,
        declaredTargetIds: [
          ...(command.targetId ? [command.targetId] : []),
          ...(command.targetIds ?? []),
        ],
        hostTargetId: command.targetIds?.[0],
        selectedCardIds: declaredTargets,
        xValue: command.xValue,
      });
      logMove(state, {
        playerId: command.playerId,
        type: "framework.play",
        message: `${state.players[command.playerId].name} plays ${definition.name}${mode.label ? `: ${mode.label}` : ""}.`,
        public: true,
      });
      recordCardPlayed(state, command.cardId, command.playerId);
      // Rule 114.1b - opponents receive priority to respond with Counter - Play effects.
      state.responseWindow = { openFor: opponentOf(command.playerId), kind: "counter-play" };
      return ok(state);
    }

    case "setCard": {
      if (state.phase.name !== "primary")
        return fail(state, "Cards can only be set during your Primary Phase.");
      if (command.playerId !== state.activePlayer) return fail(state, "It is not your turn.");
      if (!inHand(state, command.cardId, command.playerId)) {
        return fail(state, "You can only set cards from your hand.");
      }
      const definition = getDefinition(state, command.cardId);
      const settable =
        (definition.cardType === "accessory" && definition.subtype === "trap") ||
        ("keywords" in definition && definition.keywords?.includes("ambush"));
      if (!settable) {
        return fail(state, "Only Traps and cards with Ambush can be set (rule 503.1c).");
      }
      if (exclusiveNameConflict(state, definition, command.playerId))
        return fail(
          state,
          `Only one copy of "${definition.name}" can be under your control (Exclusive).`,
        );
      const card = state.cards[command.cardId];
      moveCardToZone(state, card.instanceId, "accessory");
      card.faceDown = true;
      card.ready = true;
      card.setOnTurn = state.turnNumber;
      fireTriggers(
        state,
        { event: "cardSet", sourceId: command.cardId, cardType: definition.cardType },
        { state, playerId: command.playerId, sourceId: command.cardId },
      );
      logMove(state, {
        playerId: command.playerId,
        type: "framework.set",
        message: `${state.players[command.playerId].name} sets a card face down.`,
        public: true,
      });
      return ok(state);
    }

    case "respond": {
      if (!state.responseWindow) return fail(state, "No response window is open.");
      const window = state.responseWindow;
      const answeredInitialCost = answeredPlayInitialCost(state);
      const answeredStandbyId = state.standby.at(-1)?.id;
      const answeredTargets = answeredTargetObjects(state);
      if (state.standby.at(-1)?.controller === command.playerId) {
        return fail(state, "Counter responses can only answer an opponent's action (rule 114.1).");
      }
      const card = state.cards[command.cardId];
      if (!card) return fail(state, `Unknown card: ${command.cardId}`);
      const definition = getDefinition(state, command.cardId);
      const fromHand =
        (card.zone === "hand" && card.controller === command.playerId) ||
        !!playPermission(state, command.cardId, command.playerId);
      const setAccessory =
        canActivateSetCard(state, command.cardId) && card.controller === command.playerId;

      // 400.11. Krung extends the Accessory Zone only for this activation.
      // All zone-origin triggers still inspect the real departure zone.
      const handAmbush =
        card.zone === "hand" &&
        !!state.ambushFromHand?.[command.playerId] &&
        definition.cardType === "clash" &&
        definition.keywords?.includes("ambush") === true;
      if (fromHand && !handAmbush) {
        // Rule 304.8 - Traps may only be activated from the Accessory Zone;
        // rule 704.17h - the same restriction applies to Ambush Clash cards.
        if (definition.cardType === "accessory") {
          return fail(state, "Traps can only be activated from your Accessory Zone (rule 304.8).");
        }
        if (definition.cardType === "clash" && definition.keywords?.includes("ambush")) {
          return fail(
            state,
            "Clash cards with Ambush can only be activated from your Accessory Zone (rule 704.17h).",
          );
        }
      }
      if (setAccessory && card.setOnTurn === state.turnNumber) {
        return fail(state, "That card can't be activated the turn it was set (rule 304.7).");
      }
      const ambush = "ambush" in definition ? definition.ambush : undefined;
      const tags =
        ambush?.counterTags ??
        (definition.cardType === "action" || definition.cardType === "accessory"
          ? (definition.counterTags ?? [])
          : definition.cardType === "clash"
            ? (definition.counterTags ?? [])
            : []);
      if (!tags.includes(window.kind)) {
        return fail(state, `That card can't answer a ${window.kind} window.`);
      }
      if (!fromHand && !setAccessory) {
        return fail(state, "You can only respond with a Quick Action from hand or a set card.");
      }
      if (exclusiveNameConflict(state, definition, command.playerId, command.cardId))
        return fail(
          state,
          `Only one copy of "${definition.name}" can be under your control (Exclusive).`,
        );
      if (definition.cardType === "accessory" && definition.subtype !== "trap" && !ambush) {
        return fail(state, "Only Traps can be activated from the Accessory Zone.");
      }
      if (
        (definition.cardType === "action" ||
          (definition.cardType === "accessory" && definition.subtype === "trap") ||
          definition.cardType === "clash") &&
        definition.responseCondition &&
        !conditionMet(state, definition.responseCondition, card)
      ) {
        return fail(state, "The card's response condition is not met.");
      }
      const counterEffects =
        definition.cardType === "accessory" && definition.subtype === "trap"
          ? definition.counterEffects
          : undefined;
      if (counterEffects && (command.modeIndex !== undefined || command.modeIndices !== undefined))
        return fail(state, "This Trap's response line is selected by the current window.");
      if (counterEffects && counterEffects[window.kind] === undefined)
        return fail(state, "This Trap has no effect for the current response window.");
      const mode =
        definition.cardType === "clash" && definition.ambushCost?.onEntry
          ? { effects: definition.ambushCost.onEntry }
          : ambush
            ? { effects: ambush.effects }
            : counterEffects
              ? { effects: counterEffects[window.kind] ?? [] }
              : declaredMode(
                  state,
                  definition,
                  command.cardId,
                  command.modeIndex,
                  command.modeIndices,
                );
      if (typeof mode === "string") return fail(state, mode);
      const chosenError = chosenTargetsError(
        state,
        mode.effects,
        command.playerId,
        command.cardId,
        command.targetId,
        command.targetIds,
        command.xValue,
      );
      if (chosenError) return fail(state, chosenError);
      const declaredTargets = declaredTargetsFor(
        state,
        definition,
        command.playerId,
        command.cardId,
        command.targetId,
        command.targetIds,
        command.xValue,
      );
      if (typeof declaredTargets === "string") return fail(state, declaredTargets);
      const declaredVersions = targetObjectVersions(state, [
        ...(command.targetId ? [command.targetId] : []),
        ...(command.targetIds ?? []),
        ...(declaredTargets ?? []),
      ]);
      let cost = declaredCost(definition, command.xValue);
      if (typeof cost === "string") return fail(state, cost);
      if (command.manifest) {
        if (definition.cardType !== "action")
          return fail(state, "An activation cannot be played with Manifest.");
        cost = { total: 0 };
      }
      if (ambush) cost = ambush.cost;
      if (definition.cardType === "clash" && definition.ambushCost) {
        const { reducePerAmbush: color, portalOpen, default: base } = definition.ambushCost;
        cost = state.portalOpen ? (portalOpen ?? base) : base;
        if (color && state.clashAmbushedThisTurn) {
          const required = cost.pips?.[color] ?? 0;
          const amount = Math.min(state.clashAmbushedThisTurn, required);
          cost = {
            total: Math.max(0, cost.total - amount),
            pips: { ...cost.pips, [color]: required - amount },
          };
        }
      }
      if (command.alternateCostCardIds?.length && !fromHand)
        return fail(state, "A set card cannot use a play cost.");
      const alternate = alternatePaymentPlan(
        state,
        definition,
        command.playerId,
        command.alternateCostCardIds,
      );
      if (typeof alternate === "string") return fail(state, alternate);
      const free = zeroCostPayment(
        state,
        command.playerId,
        definition,
        command.declineZeroCost,
        command.xValue,
        Boolean(alternate.length || command.manifest),
      );
      if (typeof free === "string") return fail(state, free);
      if (alternate.length || free) cost = { total: 0 };
      if (definition.cardType === "action" || (definition.cardType === "clash" && fromHand))
        cost = applyPlayCostIncreases(state, cost, command.cardId);
      cost = applySelfCostReduction(
        state,
        cost,
        definition,
        command.playerId,
        command.cardId,
        command.declineSelfCostReduction,
        command.declinedConditionalDiscounts,
        command.selfCostReductionCount,
      );
      const healthReduction = command.healthReduction ?? 0;
      if (
        !Number.isInteger(healthReduction) ||
        healthReduction < 0 ||
        (healthReduction > 0 &&
          (definition.cardType !== "action" ||
            !definition.healthCostReduction ||
            healthReduction > definition.healthCostReduction.max ||
            healthReduction > state.players[command.playerId].health))
      )
        return fail(state, "That health reduction cannot pay this card's cost.");
      if (definition.cardType === "action" && definition.healthCostReduction) {
        const color = definition.healthCostReduction.color;
        cost = {
          ...cost,
          total: Math.max(0, cost.total - healthReduction),
          pips: { ...cost.pips, [color]: Math.max(0, (cost.pips?.[color] ?? 0) - healthReduction) },
        };
      }
      const costSacrificeIds = command.costReductionSacrificeIds ?? [];
      const sacrificeCost = applySacrificeCostReduction(
        state,
        cost,
        definition,
        command.playerId,
        command.cardId,
        costSacrificeIds,
      );
      if (typeof sacrificeCost === "string") return fail(state, sacrificeCost);
      cost = sacrificeCost;
      const discardCost =
        definition.cardType === "accessory" && definition.subtype === "trap"
          ? definition.activationDiscard
          : undefined;
      const discardIds = command.discardCostIds ?? [];
      if (
        !discardPlayCostValid(
          state,
          definition,
          discardIds,
          definition.cardType === "action"
            ? (definition.additionalDiscard ?? 0)
            : (discardCost?.amount ?? 0),
        ) ||
        new Set(discardIds).size !== discardIds.length ||
        discardIds.some(
          (id) =>
            id === command.cardId ||
            !inHand(state, id, command.playerId) ||
            (discardCost?.cardTypes &&
              !discardCost.cardTypes.includes(getDefinition(state, id).cardType)),
        )
      )
        return fail(state, "Declare legal cards to discard as the activation cost (602.1).");
      // Quick Actions are plays; Traps and Ambush are activations.
      const reductionScope =
        definition.cardType === "action" || (definition.cardType === "clash" && fromHand)
          ? "play"
          : "trapActivation";
      cost = applyPlayCostReductions(
        state,
        cost,
        definition,
        command.playerId,
        command.cardId,
        reductionScope,
      );
      const sendCostIds = command.sendCostCardIds ?? [];
      const sendError = additionalSendError(
        state,
        definition,
        command.playerId,
        command.cardId,
        sendCostIds,
      );
      if (sendError) return fail(state, sendError);
      cost = applyDiscardPlayDiscount(cost, definition, discardIds.length);
      cost = permittedPaymentCost(state, command.cardId, command.playerId, cost);
      const substituted = substitutedCost(state, command.playerId, cost, command.substitutePips);
      if (typeof substituted === "string") return fail(state, substituted);
      cost = substituted;
      cost = applyTargetingCost(
        state,
        command.playerId,
        cost,
        mode.effects,
        declaredTargets,
        command.targetId,
        command.targetIds,
      );
      if (definition.cardType === "action" && definition.distinctColorPayment)
        cost = { ...cost, distinctColors: true };
      if (previewPayment) return { success: true, state, resourceCost: cost };
      if (!cost.distinctColors && !canPayCost(state, command.playerId, cost)) {
        return fail(state, "You don't have enough ready resources to pay the cost.");
      }
      const payment = payCostWithColors(
        state,
        command.playerId,
        cost,
        command.resourcePayment,
        command.cardId,
      );
      if (typeof payment === "string") return fail(state, payment);
      consumePipSubstitution(state, command.playerId, definition, command.substitutePips?.length);
      if (command.manifest)
        payManifest(
          state,
          command.playerId,
          command.cardId,
          command.manifestCardIds,
          command.manifestIndex,
        );
      payAdditionalSend(state, command.playerId, sendCostIds);

      executeEffects([{ type: "discardSelected" }], {
        state,
        playerId: command.playerId,
        sourceId: command.cardId,
        selectedCardIds: discardIds,
      });
      consumeNextReduction(state, definition, command.playerId, reductionScope);
      if (healthReduction)
        loseContenderHealth(state, command.playerId, healthReduction, command.cardId);
      for (const id of costSacrificeIds)
        executeEffects(
          [{ type: "sendToOblivion", target: { type: "selected", zones: ["clash"] } }],
          { state, playerId: command.playerId, sourceId: command.cardId, selectedCardIds: [id] },
        );

      payAlternateCards(state, command.playerId, alternate);
      const playedFrom = card.zone;
      const respondingFromAccessory = setAccessory || handAmbush;
      if (respondingFromAccessory) card.faceDown = false;
      if (!setAccessory) {
        moveCardToZone(state, card.instanceId, "standby");
      }
      enterStandby(state, {
        id: `standby-${state.nextStandbyNumber++}`,
        controller: command.playerId,
        cardId: command.cardId,
        drawnAtPlay: state.drawnThisTurn[command.playerId],
        playCostTotal: cost.total,
        paidResourceIds: payment.ids,
        paidResourceColors: payment.colors,
        sourceObjectVersion: state.cards[command.cardId].objectVersion ?? 0,
        targetObjectVersions: declaredVersions,
        targetId: command.targetId,
        declaredTargetIds: [
          ...(command.targetId ? [command.targetId] : []),
          ...(command.targetIds ?? []),
        ],
        selectedCardIds: declaredTargets,
        xValue: command.xValue,
        trapActivation: respondingFromAccessory,
        playedFrom,
        hostTargetId: command.targetIds?.[0],
        modeIndex: command.modeIndex,
        modeIndices: command.modeIndices,
        ...(ambush || counterEffects || command.modeIndices ? { effects: mode.effects } : {}),
        answeredPlayInitialCost: answeredInitialCost,
        answeredStandbyId,
        answeredTargets,
      });
      if (respondingFromAccessory)
        fireTriggers(
          state,
          { event: "trapActivated", sourceId: command.cardId, eventCardId: command.cardId },
          { state, playerId: command.playerId, sourceId: command.cardId },
        );
      else recordCardPlayed(state, command.cardId, command.playerId);
      logMove(state, {
        playerId: command.playerId,
        type: "framework.respond",
        message: `${state.players[command.playerId].name} responds with ${definition.name}${mode.label ? `: ${mode.label}` : ""}.`,
        public: true,
      });
      state.responseWindow = {
        openFor: opponentOf(command.playerId),
        kind: respondingFromAccessory ? "counter-trap" : "counter-play",
      };
      return ok(state);
    }

    case "activatePortal": {
      if (state.phase.name !== "primary")
        return fail(state, "The Portal can only be activated during your Primary Phase.");
      if (command.playerId !== state.activePlayer) return fail(state, "It is not your turn.");
      if (isPortalSuppressed(state, command.playerId)) {
        return fail(state, "A card effect prevents activating the Portal right now.");
      }
      // Static Portal cost reductions ("The Portal costs one less resource
      // of any color to activate").
      let portalTotal = PORTAL_ACTIVATION_COST.total;
      for (const view of activeStaticAbilities(state)) {
        const reduction =
          view.ability.kind === "static" ? view.ability.portalCostReduction : undefined;
        if (view.source.controller !== command.playerId)
          portalTotal += view.ability.portalCostIncreaseForOpponent ?? 0;
        portalTotal -= reduction ?? 0;
      }
      const costError = payCost(state, command.playerId, { total: Math.max(0, portalTotal) });
      if (costError) return fail(state, costError);
      state.portalOpen = !state.portalOpen;
      logMove(state, {
        playerId: command.playerId,
        type: "framework.portal",
        message: `The Portal is now ${state.portalOpen ? "open" : "closed"}.`,
        public: true,
      });
      fireTriggers(
        state,
        { event: "portalActivated" },
        { state, playerId: command.playerId, sourceId: command.playerId },
      );
      checkStateBasedActions(state);
      return ok(state);
    }

    case "attachWeapon": {
      if (state.phase.name !== "primary")
        return fail(state, "Weapons attach during your Primary Phase.");
      if (command.playerId !== state.activePlayer) return fail(state, "It is not your turn.");
      const weapon = state.cards[command.weaponId];
      if (
        !weapon ||
        weapon.controller !== command.playerId ||
        (weapon.zone !== "accessory" && !(weapon.zone === "clash" && weapon.attachedTo)) ||
        weapon.faceDown
      ) {
        return fail(state, "That Weapon is not available in play.");
      }
      const definition = getDefinition(state, command.weaponId);
      if (
        definition.cardType !== "accessory" ||
        !definition.attachCost ||
        definition.effectAttachOnly
      ) {
        return fail(state, "That card has no attach cost.");
      }
      const host = state.cards[command.targetId];
      if (!host || host.controller !== command.playerId) {
        return fail(state, "You can only attach to cards you control.");
      }
      const hostDefinition = getDefinition(state, command.targetId);
      const expectedHost = definition.subtype === "contender-weapon" ? "contender" : "clash";
      if (
        weapon.temporaryMods.some((mod) =>
          mod.prohibitedAttachmentHostTypes?.includes(expectedHost),
        )
      )
        return fail(state, "A card effect prevents this Weapon from attaching to that card type.");
      if (hostDefinition.cardType !== expectedHost) {
        return fail(
          state,
          `That Weapon attaches to a ${expectedHost === "contender" ? "Contender" : "Clash card"}.`,
        );
      }
      // "This Weapon can only be attached to a [X] ...": the printed host
      // restriction filters legal hosts at attach time.
      const restriction =
        definition.cardType === "accessory" ? definition.attachRestriction : undefined;
      if (restriction) {
        const hostSelector = restriction.host;
        const legalHosts =
          hostSelector.type === "card"
            ? resolveEffectTargets(
                state,
                {
                  ...hostSelector,
                  zones: hostSelector.zones ?? ["clash", "accessory", "contender"],
                },
                {
                  state,
                  playerId: command.playerId,
                  sourceId: command.weaponId,
                  targetId: command.targetId,
                },
              )
            : [];
        if (!legalHosts.includes(command.targetId)) {
          return fail(state, "That Weapon can only be attached to its printed host.");
        }
      }
      // The host must be a face-up permanent in its play zone.
      const hostInPlay =
        expectedHost === "contender"
          ? host.zone === "contender"
          : host.zone === "clash" && !host.faceDown;
      if (!hostInPlay) {
        return fail(state, "You can only attach to a card in play.");
      }
      if (!canAddWeaponAttachment(state, host.instanceId, command.weaponId)) {
        return fail(state, "That card already has a Weapon attached (rule 305.10).");
      }
      if (command.sendForAttachId === command.targetId)
        return fail(state, "The host cannot be sent to pay its own attachment cost.");
      const costError = payWeaponCost(state, command, true);
      if (costError) return fail(state, costError);
      state.nextAttachReduction[command.playerId] = undefined;
      const healthLoss = definition.conditionalAttachCost?.healthLoss;
      if (
        healthLoss &&
        !resolveEffectTargets(state, healthLoss.unlessHost, {
          state,
          playerId: command.playerId,
          sourceId: command.weaponId,
        }).includes(command.targetId)
      ) {
        loseContenderHealth(state, command.playerId, healthLoss.amount, command.weaponId);
      }
      weapon.attachedTo = command.targetId;
      if (definition.subtype === "weapon") {
        // Rule 407.3 - attached Weapons move to the Clash Zone.
        weapon.zone = "clash";
      }
      logMove(state, {
        playerId: command.playerId,
        type: "framework.attach",
        message: `${definition.name} is attached.`,
        public: true,
      });
      fireTriggers(
        state,
        { event: "attached", sourceId: command.weaponId, eventCardId: command.weaponId },
        { state, playerId: command.playerId, sourceId: command.weaponId },
      );
      return ok(state);
    }

    case "detachWeapon": {
      if (state.phase.name !== "primary")
        return fail(state, "Weapons detach during your Primary Phase.");
      if (command.playerId !== state.activePlayer) return fail(state, "It is not your turn.");
      const weapon = state.cards[command.weaponId];
      if (!weapon || weapon.controller !== command.playerId || !weapon.attachedTo) {
        return fail(state, "That Weapon is not attached.");
      }
      const definition = getDefinition(state, command.weaponId);
      if (
        definition.cardType !== "accessory" ||
        !definition.attachCost ||
        definition.effectAttachOnly
      ) {
        return fail(state, "That card has no attach cost.");
      }
      const costError = payWeaponCost(state, command, false);
      if (costError) return fail(state, costError);
      detachCard(state, weapon, command.playerId);
      logMove(state, {
        playerId: command.playerId,
        type: "framework.detach",
        message: `${definition.name} is detached.`,
        public: true,
      });
      return ok(state);
    }

    case "initiateClash": {
      const error = initiateClash(state, command.playerId, command.attackerId, command.targetId);
      if (error) return fail(state, error);
      checkStateBasedActions(state);
      return ok(state);
    }

    case "declareObstructors": {
      const error = declareObstructors(state, command.playerId, command.obstructorIds);
      if (error) return fail(state, error);
      checkStateBasedActions(state);
      return ok(state);
    }

    case "activateAbility": {
      const card = state.cards[command.cardId];
      if (!card || card.controller !== command.playerId) {
        return fail(state, "That card isn't yours.");
      }
      const definition = getDefinition(state, command.cardId);
      // Activated abilities resolve by printed index first, then by granted
      // index ("Attached Clash card gets, \"Once per turn ... \"").
      const printedAbilities = abilitiesOf(definition);
      const ability = abilitiesForActivation(state, command.cardId)[command.abilityIndex];
      if (ability?.kind !== "activated") {
        return fail(state, "That card has no activated ability at that index.");
      }
      if (ability.graft && (card.attachedTo || definition.cardType !== "clash"))
        return fail(state, "A Grafted card cannot activate Graft (703.23d).");
      if (
        ability.action &&
        (state.phase.name !== "primary" ||
          state.activePlayer !== command.playerId ||
          state.standby.length > 0)
      )
        return fail(state, "Action requires empty Standby during your Primary Phase (703.22).");
      if (command.useFreeAction && (!ability.action || card.freeActionTurn !== state.turnNumber))
        return fail(state, "That Action cannot be activated for free.");
      const costIndex = command.costIndex ?? 0;
      if (
        !Number.isInteger(costIndex) ||
        costIndex < 0 ||
        costIndex > (ability.alternateCosts?.length ?? 0)
      )
        return fail(state, "Declare a legal activation cost option.");
      const activationCost = command.useFreeAction
        ? undefined
        : costIndex === 0
          ? ability.cost
          : ability.alternateCosts?.[costIndex - 1];
      if (
        activationRequiresX(ability, activationCost) &&
        (command.xValue === undefined ||
          !Number.isSafeInteger(command.xValue) ||
          command.xValue < 0)
      )
        return fail(state, "Declare a non-negative integer X for that ability (rule 107.3a/e).");
      // "You may discard this card from your hand. If you do, ..." — a
      // discardSelf cost activates the card straight from hand (rule 602.1c).
      const fromHand = activationCost?.kind === "discardSelf" || ability.activation === "hand";
      // An oblivion-marked activation resolves from the owner's Oblivion.
      const fromOblivion = ability.activation === "oblivion";
      if (fromOblivion && card.zone !== "oblivion") {
        return fail(state, "That ability can only be activated from your Oblivion.");
      }
      if (fromHand && card.zone !== "hand") {
        return fail(state, "That ability can only be activated from your hand.");
      }
      if (!fromHand && !fromOblivion && !isInPlayZone(card)) {
        return fail(state, "That card isn't a permanent you control.");
      }
      // "Loses all effects and abilities": suppressed cards don't activate.
      if (isSuppressed(state, card.instanceId) && command.abilityIndex < printedAbilities.length) {
        return fail(state, "That card's abilities are suppressed.");
      }
      // A gated activation ("If you control a ...") is illegal while its
      // condition is unmet (rule 603.4 applies to activations too).
      if (ability.condition && !conditionMet(state, ability.condition, card)) {
        return fail(state, "That ability's condition isn't currently met.");
      }
      // Rule 602.2 - activated abilities are activated during the Primary Phase.
      // Counter activations answer an open response window instead; the
      // attacking player may activate during C6.1 before damage (504.2f,
      // v8.0: "the attacking player gains priority here for effects").
      const window = state.responseWindow;
      const answeredInitialCost = answeredPlayInitialCost(state);
      const answeredStandbyId = state.standby.at(-1)?.id;
      const answeredTargets = answeredTargetObjects(state);
      const counterKind =
        ability.counter === "play"
          ? "counter-play"
          : ability.counter === "trap"
            ? "counter-trap"
            : "counter-attack";
      const asCounter =
        (ability.counter !== undefined ||
          (ability.graft && canCounterWithGraft(state, command.playerId))) &&
        window !== null &&
        window.openFor === command.playerId &&
        window.kind === counterKind;
      if (window && (!asCounter || state.standby.at(-1)?.controller === command.playerId)) {
        return fail(state, "That ability cannot answer this response window (rule 114.1).");
      }
      if (ability.counter !== undefined && !asCounter) {
        return fail(state, "That Counter ability requires its matching response window (504.2b).");
      }
      const beforeDamageActivation =
        state.phase.name === "clash" &&
        state.clash?.step === "beforeDamage" &&
        !state.clash.attackerPassedBeforeDamage &&
        command.playerId === state.activePlayer;
      if (
        !asCounter &&
        ability.phase === "primary" &&
        (state.phase.name !== "primary" || command.playerId !== state.activePlayer)
      ) {
        return fail(state, "That ability can only be activated during your Primary Phase.");
      }
      if (!asCounter && ability.phase === "resource") {
        if (
          state.phase.name !== "expansion" ||
          state.phase.step !== "resource" ||
          command.playerId !== state.activePlayer
        ) {
          return fail(state, "That ability can only be activated during your Resource Step.");
        }
      } else if (!asCounter && !beforeDamageActivation && state.phase.name !== "primary") {
        return fail(state, "Activated abilities can only be activated during your Primary Phase.");
      }
      if (!asCounter && command.playerId !== state.activePlayer)
        return fail(
          state,
          "Ordinary abilities can only be activated during your own turn (602.2).",
        );
      if (asCounter && command.playerId !== state.activePlayer) {
        // Countering during the opponent's turn is still legal; the window is
        // the gate. No further turn check is needed here.
      }
      const firstUse = oncePerTurnObjectKey(card, ability.oncePerTurnKey ?? command.abilityIndex);
      const onceKey =
        ability.twicePerTurn && state.oncePerTurnUsed[firstUse] ? firstUse + "#2" : firstUse;
      const counterAttackKey = oncePerTurnObjectKey(
        card,
        ability.oncePerTurnKey ?? command.abilityIndex,
      );
      if (
        asCounter &&
        counterKind === "counter-attack" &&
        state.clash?.counterAttackUsed?.[counterAttackKey]
      ) {
        return fail(
          state,
          "That Counter - Attack ability has already been activated this Counter Step (504.2b).",
        );
      }
      if ((ability.oncePerTurn || ability.action) && state.oncePerTurnUsed[onceKey]) {
        return fail(state, "That ability has already been activated this turn.");
      }
      if (
        ability.notTheTurnItEntered &&
        state.cards[command.cardId].enteredPlayOnTurn === state.turnNumber
      ) {
        return fail(state, "That effect can't be activated the turn this card entered play.");
      }
      // Rule 113.6b - each chosen top-level effect consumes one declared
      // target, in the order the player listed them.
      const declaredTargets = [
        ...(command.targetId !== undefined ? [command.targetId] : []),
        ...(command.targetIds ?? []),
      ];
      const costSelector = collectChosenCostSelectorEntries(activationCost)[0];
      if (
        costSelector &&
        !resolveEffectTargets(state, costSelector.target, {
          state,
          playerId: command.playerId,
          sourceId: command.cardId,
          targetId: declaredTargets[0],
          declaredTargetIds: declaredTargets,
        }).length
      )
        return fail(state, "Declare a legal target for the activation cost (113.6b).");
      let chosenOrdinal = costSelector ? 1 : 0;
      let targetsError: string | null = null;
      const effectHostTargets: (string | undefined)[] = [];
      const effectTargets = ability.effects.map((effect) => {
        const selectors = collectChosenSelectors([effect]);
        if (selectors.length === 0) {
          effectHostTargets.push(undefined);
          return undefined;
        }
        const selector = selectors[0];
        const slot = selector.type === "declared" ? selector.index : chosenOrdinal;
        const declared = declaredTargets[slot];
        if (selector.type === "declared" && selector.optional && declared === undefined) {
          chosenOrdinal = Math.max(chosenOrdinal, slot + 1);
          effectHostTargets.push(undefined);
          return undefined;
        }
        const resolved = resolveEffectTargets(state, selectors[0], {
          state,
          playerId: command.playerId,
          sourceId: command.cardId,
          targetId: declared,
          declaredTargetIds: declaredTargets,
        });
        if (resolved.length === 0 && targetsError === null) {
          targetsError = `Chosen target ${chosenOrdinal + 1} is not legal for its effect (rule 113.6b).`;
        }
        if (
          ability.graft &&
          resolved[0] &&
          !canAddWeaponAttachment(state, resolved[0], command.cardId)
        ) {
          targetsError = "That host has no available Weapon slot.";
        }
        chosenOrdinal = Math.max(chosenOrdinal, slot + 1);
        // A two-target attachment binds its host from the next declaration.
        if (effect.type === "attach" && selectors.length > 1) {
          const hostDeclared = declaredTargets[chosenOrdinal];
          const hostResolved = resolveEffectTargets(state, selectors[1], {
            state,
            playerId: command.playerId,
            sourceId: command.cardId,
            targetId: hostDeclared,
          });
          if (hostResolved.length === 0 && targetsError === null) {
            targetsError = `Chosen target ${chosenOrdinal + 1} is not legal for its effect (rule 113.6b).`;
          }
          chosenOrdinal += 1;
          effectHostTargets.push(hostDeclared);
        } else {
          effectHostTargets.push(undefined);
        }
        return declared;
      });
      if (targetsError) return fail(state, targetsError);
      const declaredVersions = targetObjectVersions(state, declaredTargets);
      const grantingCard = ability.grantedBy
        ? {
            id: ability.grantedBy,
            objectVersion: state.cards[ability.grantedBy].objectVersion ?? 0,
          }
        : undefined;
      const sourceVersion = card.objectVersion ?? 0;
      const requiredDeclared = declaredTargets;
      if (ability.requiredTargets) {
        const requirement = ability.requiredTargets;
        const count = state.portalOpen
          ? (requirement.portalAmount ?? requirement.amount)
          : requirement.amount;
        const legal = resolveEffectTargets(state, requirement.target, {
          state,
          playerId: command.playerId,
          sourceId: command.cardId,
        });
        if (
          requiredDeclared.length !== count ||
          new Set(requiredDeclared).size !== count ||
          requiredDeclared.some((id) => !legal.includes(id)) ||
          (requirement.sameController &&
            new Set(requiredDeclared.map((id) => state.cards[id].controller)).size > 1)
        )
          return fail(state, "Declare all required legal targets before activating the ability.");
      }
      const sendCostIds = command.sendCostCardIds ?? [];
      const eligibleSendCosts = ability.sendCost
        ? activationSendCostCandidates(
            state,
            command.playerId,
            command.cardId,
            ability.sendCost.target,
          )
        : [];
      if (
        sendCostIds.length !== (ability.sendCost?.amount ?? 0) ||
        new Set(sendCostIds).size !== sendCostIds.length ||
        sendCostIds.some((id) => !eligibleSendCosts.includes(id))
      )
        return fail(state, "Declare all legal cards to send as the activation cost (rule 602.2b).");
      const discardIds = command.discardCostIds ?? [];
      const discard = ability.discardCost;
      if (
        discard
          ? command.xValue !== undefined ||
            discardIds.length < discard.min ||
            discardIds.length > (discard.max ?? Infinity) ||
            new Set(discardIds).size !== discardIds.length ||
            discardIds.some((id) => id === command.cardId || !inHand(state, id, command.playerId))
          : discardIds.length > 0
      )
        return fail(state, "Declare legal cards to discard for this ability (107.3c).");
      // Validate all Engage requirements before paying resources, including a target surcharge.
      const engageSelector: AcTarget | undefined =
        activationCost?.kind === "engage"
          ? activationCost.target
          : activationCost?.kind === "resources" && activationCost.engageSource
            ? { type: "source" }
            : undefined;
      let engageTarget: string | undefined;
      if (engageSelector) {
        [engageTarget] = resolveEffectTargets(state, engageSelector, {
          state,
          playerId: command.playerId,
          sourceId: command.cardId,
          targetId: declaredTargets[0],
          declaredTargetIds: declaredTargets,
          ...(grantingCard ? { bindings: { grantingCard: grantingCard.id } } : {}),
        });
        if (engageTarget && isContenderLockedOut(state, engageTarget))
          return fail(state, "Contenders can't be engaged while the Garrison static is active.");
        if (!engageTarget || !state.cards[engageTarget].ready) {
          return fail(state, "The engage cost can't be paid (the card isn't ready).");
        }
      }
      const additional = targetingCost(
        state,
        command.playerId,
        ability.requiredTargets ? declaredTargets : declaredTargets.slice(0, chosenOrdinal),
      );
      if (activationCost?.kind !== "resources") {
        if (!additional && command.resourcePayment !== undefined)
          return fail(state, "There is no activation resource cost to pay.");
        if (
          additional &&
          payActivationResources(
            state,
            command.playerId,
            { total: additional },
            command.resourcePayment,
          )
        )
          return fail(state, "Cannot pay Shroud (704.38).");
      }
      let temperGraft = false;
      if (activationCost?.kind === "resources") {
        // Rule 602.1 - resource costs are paid before the effects resolve.
        let cost = activationCost.cost;
        if (cost.x) {
          cost = declaredResourceCost(cost, command.xValue ?? 0);
        }
        cost = { ...cost, total: cost.total + additional };
        const costError = ability.graft
          ? payGraftResources(
              state,
              command.playerId,
              cost,
              command.resourcePayment,
              command.declineGraftTemper,
            )
          : payActivationResources(
              state,
              command.playerId,
              cost,
              command.resourcePayment,
              ability.colorHistory,
            );
        if (typeof costError === "string") return fail(state, costError);
        if (costError) {
          temperGraft = costError.temper;
          const counts = (state.graftActivationsThisTurn ??= {});
          counts[command.playerId] = (counts[command.playerId] ?? 0) + 1;
        }
      }
      if (
        activationCost?.kind === "removeCounters" &&
        !payTriggerCost(state, activationCost, {
          state,
          playerId: command.playerId,
          sourceId: command.cardId,
          targetId: command.targetId,
          declaredTargetIds: declaredTargets,
        })
      )
        return fail(state, "Not enough counters to activate this ability.");
      if (activationCost?.kind === "health") {
        if (
          !payTriggerCost(state, activationCost, {
            state,
            playerId: command.playerId,
            sourceId: command.cardId,
            targetId: command.targetId,
            xValue: command.xValue,
          })
        )
          return fail(state, "The health cost can't be paid.");
      }
      if (activationCost?.kind === "exhaust") {
        if (
          !payTriggerCost(state, activationCost, {
            state,
            playerId: command.playerId,
            sourceId: command.cardId,
            targetId: command.targetId,
          })
        )
          return fail(state, "The exhaust cost can't be paid.");
      }
      if (activationCost?.kind === "sendSelf") {
        if (
          !payTriggerCost(state, activationCost, {
            state,
            playerId: command.playerId,
            sourceId: command.cardId,
          })
        )
          return fail(state, "The send cost can't be paid.");
      }
      if (activationCost?.kind === "discardSelf") {
        payTriggerCost(state, activationCost, {
          state,
          playerId: command.playerId,
          sourceId: command.cardId,
        });
      }
      if (engageTarget) {
        state.cards[engageTarget].ready = false;
        fireTriggers(
          state,
          { event: "becomesEngaged", sourceId: engageTarget, eventCardId: engageTarget },
          { state, playerId: command.playerId, sourceId: engageTarget },
        );
        logMove(state, {
          playerId: command.playerId,
          type: "ability.cost",
          message: `${getDefinition(state, engageTarget).name} engages to pay the ability cost.`,
          public: true,
        });
      }
      for (const id of sendCostIds) {
        const name = getDefinition(state, id).name;
        moveCardToZone(state, id, "oblivion", command.playerId, "send");
        logMove(state, {
          type: "ability.cost.send",
          playerId: command.playerId,
          public: true,
          message: `${name} is sent to Oblivion as an activation cost.`,
        });
      }
      if (discard)
        executeEffects([{ type: "discardSelected" }], {
          state,
          playerId: command.playerId,
          sourceId: command.cardId,
          selectedCardIds: discardIds,
        });
      if (ability.oncePerTurn || ability.action) state.oncePerTurnUsed[onceKey] = true;
      if (command.useFreeAction) card.freeActionTurn = undefined;
      if (asCounter && counterKind === "counter-attack" && state.clash) {
        (state.clash.counterAttackUsed ??= {})[counterAttackKey] = true;
      }
      const item: StandbyItem = {
        id: `standby-${state.nextStandbyNumber++}`,
        controller: command.playerId,
        sourceId: command.cardId,
        sourceObjectVersion: sourceVersion,
        targetObjectVersions: declaredVersions,
        declaredTargetIds: declaredTargets,
        selectedCardIds: ability.requiredTargets ? requiredDeclared : undefined,
        requiredTarget: ability.requiredTargets?.target,
        requireSameController: ability.requiredTargets?.sameController,
        answeredPlayInitialCost: answeredInitialCost,
        answeredStandbyId,
        answeredTargets,
        grantingCard,
        effects: temperGraft
          ? ability.effects.map((e) => (e.type === "graft" ? { ...e, temper: true } : e))
          : ability.effects,
        targetId: command.targetId,
        effectTargets: chosenOrdinal > 0 ? effectTargets : undefined,
        effectHostTargets: chosenOrdinal > 0 ? effectHostTargets : undefined,
        xValue: discard?.xBonus === undefined ? command.xValue : discardIds.length + discard.xBonus,
        ...(ability.countsAsTrap ? { trapActivation: true } : {}),
        ...(!asCounter ? { isNonCounterActivation: true } : {}),
      };
      enterStandby(state, item);
      if (ability.countsAsTrap)
        fireTriggers(
          state,
          { event: "trapActivated", sourceId: card.instanceId, eventCardId: card.instanceId },
          { state, playerId: command.playerId, sourceId: card.instanceId },
        );
      if (asCounter)
        state.responseWindow = {
          openFor: opponentOf(command.playerId),
          kind: responseKindFor(state, item),
        };
      logMove(state, {
        playerId: command.playerId,
        type: "ability.activate",
        message: `${state.players[command.playerId].name} activates an ability of ${definition.name}.`,
        public: true,
      });
      checkStateBasedActions(state);
      drainPendingTriggers(state);
      return ok(state);
    }

    case "pass": {
      const playerId = command.playerId;
      if (state.responseWindow) {
        const wasCounterStep = state.clash?.step === "counter";
        const resolvedObject = state.standby.length > 0;
        if (state.standby.length > 0) {
          const passedPlayers = [...(state.responseWindow.passedPlayers ?? []), playerId];
          if (passedPlayers.length < 2) {
            state.responseWindow = {
              ...state.responseWindow,
              passedPlayers,
              openFor: opponentOf(playerId),
            };
            return ok(state);
          }
          // 409.5/605.1: both players passed the current object in succession.
          resolveTopStandby(state);
          checkStateBasedActions(state);
        }
        closeOrFlipWindow(state, resolvedObject);
        if (
          state.clash &&
          wasCounterStep &&
          state.phase.name === "clash" &&
          !state.responseWindow
        ) {
          advanceClashAfterWindow(state);
        }
        checkClashIntegrity(state);
        return ok(state);
      }
      if (state.clash && state.phase.name === "clash") {
        const error = passClashStep(state, playerId);
        if (error) return fail(state, error);
        checkStateBasedActions(state);
        checkClashIntegrity(state);
        return ok(state);
      }
      if (
        state.phase.name === "expansion" &&
        state.phase.step === "resource" &&
        playerId === state.activePlayer
      ) {
        state.phase = { name: "primary" };
        return ok(state);
      }
      return fail(state, "Nothing to pass right now.");
    }

    case "endTurn": {
      if (state.phase.name !== "primary")
        return fail(state, "You can only end your turn during your Primary Phase.");
      if (command.playerId !== state.activePlayer) return fail(state, "It is not your turn.");
      // Rule 611.2d - the turn cannot end while a forced attack that is able
      // to be declared remains undeclared.
      const forcedCard =
        ableForcedAttackCard(state, command.playerId) ??
        ableMandatoryAttackCard(state, command.playerId);
      if (forcedCard) {
        return fail(
          state,
          `${getDefinition(state, forcedCard).name} must declare its forced attack before the turn ends (rule 611.2d).`,
        );
      }
      // Rule 505.4 - a turn can't end with cards or effects in Standby.
      if (state.standby.length > 0 || state.responseWindow) {
        return fail(state, "Standby must resolve before the turn can end.");
      }
      state.phase = { name: "endOfTurn" };
      fireTriggers(
        state,
        { event: "endOfTurn" },
        { state, playerId: command.playerId, sourceId: command.playerId },
      );
      // Rule 505.2 - end-of-turn triggers resolve inside the End of Turn Phase,
      // before "until end of turn" effects expire and the next turn begins.
      drainPendingTriggers(state);
      return ok(state);
    }

    case "resolveChoice": {
      const index = state.pendingChoices.findIndex((choice) => choice.id === command.choiceId);
      if (index === -1) return fail(state, `Unknown choice: ${command.choiceId}`);
      const choice = state.pendingChoices[index];
      if (choice.playerId !== command.playerId)
        return fail(state, "That choice belongs to the other player.");

      if (
        command.resourcePayment !== undefined &&
        (choice.kind !== "option" ||
          choice.cost?.kind !== "resources" ||
          command.optionId !== "yes")
      )
        return fail(state, "Resource payment requires accepting an optional resource cost.");

      if (choice.kind === "ordering") {
        if (index !== 0) return fail(state, "The earlier ordering choice must be resolved first.");
        const ids = command.orderedIds;
        const expected = new Set(choice.candidates.map((candidate) => candidate.id));
        if (
          !ids ||
          ids.length !== expected.size ||
          new Set(ids).size !== expected.size ||
          ids.some((id) => !expected.has(id))
        )
          return fail(state, "Choose every item exactly once.");
        if (choice.purpose === "triggers") {
          const triggers = new Map(state.pendingTriggers.map((trigger) => [trigger.id, trigger]));
          if (ids.some((id) => !triggers.has(id)))
            return fail(state, "That effect batch has changed.");
          // The tray is first-to-resolve; native Standby is last-in, first-out.
          const ordered = [...ids].reverse();
          let cursor = 0;
          state.pendingTriggers = state.pendingTriggers.map((trigger) =>
            expected.has(trigger.id) ? triggers.get(ordered[cursor++])! : trigger,
          );
        } else {
          if (
            ids.some(
              (id) =>
                state.cards[id]?.zone !== "oblivion" || state.cards[id]?.owner !== choice.playerId,
            )
          )
            return fail(state, "Those cards are no longer in your Oblivion.");
          let cursor = 0;
          state.oblivionOrder[choice.playerId] = state.oblivionOrder[choice.playerId].map((id) =>
            expected.has(id) ? ids[cursor++] : id,
          );
        }
        state.pendingChoices.splice(index, 1);
        logMove(state, {
          type: "choice.ordering",
          message:
            choice.purpose === "triggers"
              ? `Simultaneous effects resolve in this order: ${ids.map((id) => choice.candidates.findIndex((candidate) => candidate.id === id) + 1).join(" → ")}.`
              : `Oblivion order, top first: ${ids.map((id) => choice.candidates.find((candidate) => candidate.id === id)!.label).join(" → ")}.`,
          public: true,
        });
        return ok(state);
      }

      if (choice.kind === "option") {
        if (!command.optionId) return fail(state, "An option id is required.");
        if (!choice.options.some((option) => option.id === command.optionId))
          return fail(state, "That option is not part of this choice.");
        if (command.resourcePayment !== undefined && choice.cost?.kind === "resources") {
          const cost = payableTriggerResources(state, choice.cost.cost, {
            state,
            playerId: choice.playerId,
            sourceId: choice.sourceId,
            xValue: choice.xValue,
          });
          const error = validateResourcePayment(
            state,
            choice.playerId,
            cost,
            command.resourcePayment,
          );
          if (error) return fail(state, error);
        }
        if (choice.effectPlay) {
          if (command.optionId === "decline") {
            state.pendingChoices.splice(index, 1);
            return ok(state);
          }
          const card = state.cards[command.optionId];
          const fromZone = choice.effectPlay.fromZone ?? "oblivion";
          if (
            fromZone === "accessory" &&
            (!card ||
              card.controller !== choice.playerId ||
              !conditionMet(state, { type: "setAmbush" }, card))
          )
            return fail(state, "The Ambush card must still be set from an earlier turn (704.17g).");
          if (!card || card.zone !== fromZone)
            return fail(
              state,
              fromZone === "hand"
                ? "That card is no longer in hand."
                : fromZone === "banished"
                  ? "That card is no longer banished."
                  : "That card is no longer in Oblivion.",
            );
          const permission =
            fromZone === "hand"
              ? undefined
              : {
                  fromZone,
                  cardId: card.instanceId,
                  objectVersion: card.objectVersion ?? 0,
                  playerId: choice.playerId,
                  turn: state.turnNumber,
                  anyColor: false,
                  banishOnLeave: choice.effectPlay.banishOnLeave ?? false,
                  additionalResourceCost: choice.effectPlay.additionalResourceCost,
                };
          const choices = [...state.pendingChoices];
          const window = state.responseWindow;
          state.pendingChoices.splice(index, 1);
          state.responseWindow = null;
          if (permission) state.playPermissions.unshift(permission);
          const result = applyCommandInternal(
            state,
            {
              ...command.play,
              type: "playCard",
              playerId: choice.playerId,
              cardId: card.instanceId,
            },
            true,
            previewPayment,
          );
          if (previewPayment) return result;
          if (!result.success) {
            state.playPermissions = state.playPermissions.filter((entry) => entry !== permission);
            state.pendingChoices = choices;
            state.responseWindow = window;
            return result;
          }
          const played = state.cards[command.optionId];
          if (choice.effectPlay.enterWithCounter && played?.zone === "standby") {
            const incoming = state.standby.find((item) => item.cardId === played.instanceId);
            if (incoming) incoming.enterWithCounter = choice.effectPlay.enterWithCounter;
          }
          if (choice.effectPlay.afterEnter && played?.zone === "standby") {
            const incoming = state.standby.find((item) => item.cardId === played.instanceId);
            if (incoming)
              incoming.afterEnter = [
                ...(incoming.afterEnter ?? []),
                {
                  effects: choice.effectPlay.afterEnter,
                  context: {
                    playerId: choice.playerId,
                    resolvedController: choice.playerId,
                    sourceId: played.instanceId,
                    sourceObjectVersion: played.objectVersion ?? 0,
                  },
                },
              ];
          }
          if (choice.effectPlay.banishAtEndOfTurn && played?.zone === "standby")
            state.endOfTurnBanishes.push({
              zone: "clash",
              cardId: played.instanceId,
              objectVersion: played.objectVersion ?? 0,
              controller: choice.playerId,
              sourceId: choice.sourceId,
            });
          return ok(state);
        }
        if (choice.mixedClashBarrierOrder) {
          const resolution = state.clash?.damageResolution;
          if (!resolution || resolution.completed)
            return fail(state, "That damage batch is no longer pending.");
          (resolution.mixedBarrierOrder[choice.mixedClashBarrierOrder.targetId] ??= []).push(
            command.optionId,
          );
          state.pendingChoices.splice(index, 1);
          return ok(state);
        }
        if (choice.sharedClashBarrierOrder) {
          const resolution = state.clash?.damageResolution;
          if (!resolution || resolution.completed)
            return fail(state, "That damage batch is no longer pending.");
          resolution.sharedBarrierFirst[choice.sharedClashBarrierOrder.targetId] =
            command.optionId === "shared";
          state.pendingChoices.splice(index, 1);
          return ok(state);
        }
        state.pendingChoices.splice(index, 1);
        const choiceCtx: EffectContext = {
          state,
          playerId: choice.playerId,
          sourceId: choice.sourceId,
          resolvedController: choice.resolvedController,
          declaredTargetIds: choice.declaredTargetIds,
          selectedCardIds: choice.selectedCardIds,
          friendlyAnchor: choice.friendlyAnchor,
          bindings: choice.bindings,
          initialAttackSnapshots: choice.initialAttackSnapshots,
          targetId: choice.targetId,
          eventCardId: choice.eventCardId,
          eventCardObjectVersion: choice.eventCardObjectVersion,
          eventSourceId: choice.eventSourceId,
          eventAmount: choice.eventAmount,
          answeredPlayInitialCost: choice.answeredPlayInitialCost,
          drawnAtPlay: choice.drawnAtPlay,
          xValue: choice.xValue,
          playCostTotal: choice.playCostTotal,
          paidResourceIds: choice.paidResourceIds,
          paidResourceColors: choice.paidResourceColors,
          playedFrom: choice.playedFrom,
          answeredStandbyId: choice.answeredStandbyId,
          answeredTargets: choice.answeredTargets,
          sourceObjectVersion: choice.sourceObjectVersion,
          sourceReferenceObjectVersion: choice.sourceReferenceObjectVersion,
          publicReveals: choice.publicReveals,
          sourceHostReference: choice.sourceHostReference,
          targetObjectVersions: choice.targetObjectVersions,
          targetObjectVersionsByIndex: choice.targetObjectVersionsByIndex,
          eventWeaponIds: choice.eventWeaponIds,
          hostTargetId: choice.hostTargetId,
        };
        if (previewPayment && command.optionId === "yes" && choice.cost?.kind === "resources")
          return {
            success: true,
            state,
            resourceCost: payableTriggerResources(state, choice.cost.cost, choiceCtx),
          };
        if (choice.triggerCopy) {
          const index = state.pendingTriggers.findIndex((t) => t.id === choice.triggerCopy);
          const original = state.pendingTriggers[index];
          if (!original || !original.mayCopy || !original.targetsDeclared)
            return fail(state, "The trigger is no longer available to copy.");
          if (command.optionId === "yes") {
            state.pendingTriggers.splice(index + 1, 0, {
              ...original,
              mayCopy: undefined,
              id: `trigger-${state.nextStandbyNumber++}`,
              targetsDeclared: false,
              targetId: undefined,
              text: "Copy of " + original.text,
              context: {
                ...original.context,
                targetId: undefined,
                hostTargetId: undefined,
                declaredTargetIds: undefined,
                targetObjectVersions: undefined,
                targetObjectVersionsByIndex: undefined,
              },
            });
            state.placedTriggerCount++;
          }
          return ok(state);
        }
        if (choice.voidPayment) {
          const position = state.pendingTriggers.findIndex(
            (entry) => entry.id === choice.voidPayment,
          );
          if (position < 0 || !choice.cost)
            return fail(state, "The Void trigger is no longer pending.");
          if (command.optionId === "yes") {
            if (!payTriggerCost(state, choice.cost, choiceCtx, command.resourcePayment))
              return fail(state, "The selected resources cannot pay for Void.");
            state.pendingTriggers[position] = {
              ...state.pendingTriggers[position],
              voidPaid: true,
            };
          } else {
            state.pendingTriggers.splice(position, 1);
            state.placedTriggerCount--;
          }
          return ok(state);
        }
        if (choice.damageRedirect) {
          const { original, recipient, damageEffect, damageContext } = choice.damageRedirect;
          const accepted =
            command.optionId === "yes" &&
            payTriggerCost(state, { kind: "engage", target: { type: "source" } }, choiceCtx);
          const redirect = accepted
            ? {
                ...damageEffect,
                redirectedDamage: { ...damageEffect.redirectedDamage, [original]: recipient },
              }
            : damageEffect;
          executeEffects([redirect], { ...damageContext, state });
          checkStateBasedActions(state);
          return ok(state);
        }
        if (choice.damageIncrease) {
          const { amount, bonus, damageEffect, damageContext } = choice.damageIncrease;
          const sent =
            command.optionId === "yes" &&
            sendCardsToOblivionSimultaneously(state, [choice.sourceId], choice.playerId).includes(
              choice.sourceId,
            );
          executeEffects([{ ...damageEffect, amount: amount + (sent ? bonus : 0) }], {
            ...damageContext,
            state,
          });
          checkStateBasedActions(state);
          return ok(state);
        }
        if (choice.paidDamagePrevention) {
          const prevention = choice.paidDamagePrevention;
          const accepted = prevention.sendIds
            ? prevention.sendIds.includes(command.optionId) &&
              sendCardsToOblivionSimultaneously(
                state,
                [command.optionId],
                choice.playerId,
              ).includes(command.optionId)
            : command.optionId === "yes" &&
              (choice.cost === undefined ||
                payTriggerCost(state, choice.cost, choiceCtx, command.resourcePayment));
          const decision = accepted
            ? prevention.limit !== undefined
              ? prevention.amount
              : true
            : false;
          if (command.resourcePayment !== undefined && !accepted)
            return fail(state, "The selected resources cannot pay this choice cost.");
          if (!prevention.damageEffect) {
            const resolution = state.clash?.damageResolution;
            if (resolution && !resolution.completed)
              (resolution.paidPreventionDecisions ??= {})[prevention.key] = decision;
          }
          if (accepted) {
            logMove(state, {
              type: "effect.prevent",
              message: `${getDefinition(state, prevention.targetId).name} prevents ${prevention.amount} damage from ${getDefinition(state, prevention.dealerId).name}.`,
              public: true,
            });
            recordAccessoryPrevention(state, choice.sourceId, choice.playerId);
            executeEffects(choice.effects, choiceCtx);
          }
          if (prevention.damageEffect && prevention.damageContext) {
            const continuation = {
              effects: [
                {
                  ...prevention.damageEffect,
                  paidPreventionDecisions: {
                    ...prevention.damageEffect.paidPreventionDecisions,
                    [prevention.key]: decision,
                  },
                },
              ],
              context: prevention.damageContext,
            };
            const nested = state.pendingChoices.at(-1);
            if (nested)
              state.pendingChoices[state.pendingChoices.length - 1] = {
                ...nested,
                continuations: [...(nested.continuations ?? []), continuation],
              };
            else executeEffects(continuation.effects, { ...continuation.context, state });
          }
          checkStateBasedActions(state);
          return ok(state);
        }
        if (command.optionId === "yes") {
          // A paid optional trigger ("You may engage your Contender. If you
          // do, draw one card.", rule 603.5): the acceptance pays the cost
          // first; an unpayable cost declines the acceptance instead.
          if (
            choice.cost !== undefined &&
            !payTriggerCost(state, choice.cost, choiceCtx, command.resourcePayment)
          ) {
            if (command.resourcePayment !== undefined)
              return fail(state, "The selected resources cannot pay this choice cost.");
            checkStateBasedActions(state);
            return ok(state);
          }
          executeEffects(choice.effects, choiceCtx);
        } else if (choice.declineEffects) {
          // "If they don't ..." — declining runs the penalty effects.
          executeEffects(choice.declineEffects, choiceCtx);
        }
        checkStateBasedActions(state);
        return ok(state);
      }

      if (choice.kind === "target") {
        if (command.optionId === undefined && choice.optional && choice.triggerTarget) {
          state.pendingChoices.splice(index, 1);
          resolveTriggerTarget(state, choice.triggerTarget.triggerId, choice.triggerTarget.slot);
          return ok(state);
        }
        if (!command.optionId) return fail(state, "A target is required.");
        if (!choice.candidates.includes(command.optionId)) {
          return fail(state, "That target is not a legal candidate.");
        }
        if (choice.triggerTarget) {
          state.pendingChoices.splice(index, 1);
          resolveTriggerTarget(
            state,
            choice.triggerTarget.triggerId,
            choice.triggerTarget.slot,
            command.optionId,
          );
          return ok(state);
        }
        if (choice.actionCopy) {
          state.pendingChoices.splice(index, 1);
          resolveActionCopyTarget(state, choice.actionCopy, command.optionId);
          return ok(state);
        }
        if (choice.damageBarrierOrder) {
          const resolution = state.clash?.damageResolution;
          if (!resolution || resolution.completed)
            return fail(state, "That damage batch is no longer pending.");
          (resolution.barrierOrder[choice.damageBarrierOrder.targetId] ??= []).push(
            Number(command.optionId),
          );
          state.pendingChoices.splice(index, 1);
          return ok(state);
        }
        if (choice.discard) {
          const error = resolveDiscardChoice(state, choice, command.optionId);
          if (error) return fail(state, error);
          state.pendingChoices.splice(index, 1);
          return ok(state);
        }
        state.pendingChoices.splice(index, 1);
        executeEffects(choice.effects, {
          state,
          playerId: choice.playerId,
          sourceId: choice.sourceId,
          resolvedController: choice.resolvedController,
          declaredTargetIds: choice.declaredTargetIds,
          selectedCardIds: choice.selectedCardIds,
          bindings: choice.bindings,
          initialAttackSnapshots: choice.initialAttackSnapshots,
          // The picked candidate becomes the binding the deferred effects'
          // chosen selectors resolve against (rule 113.6).
          targetId: command.optionId,
          eventCardId: choice.eventCardId,
          eventCardObjectVersion: choice.eventCardObjectVersion,
          eventSourceId: choice.eventSourceId,
          eventAmount: choice.eventAmount,
          answeredPlayInitialCost: choice.answeredPlayInitialCost,
          drawnAtPlay: choice.drawnAtPlay,
          xValue: choice.xValue,
          playCostTotal: choice.playCostTotal,
          paidResourceIds: choice.paidResourceIds,
          paidResourceColors: choice.paidResourceColors,
          playedFrom: choice.playedFrom,
          answeredStandbyId: choice.answeredStandbyId,
          answeredTargets: choice.answeredTargets,
          sourceObjectVersion: choice.sourceObjectVersion,
          sourceReferenceObjectVersion: choice.sourceReferenceObjectVersion,
          publicReveals: choice.publicReveals,
          sourceHostReference: choice.sourceHostReference,
          targetObjectVersions: choice.targetObjectVersions,
          targetObjectVersionsByIndex: choice.targetObjectVersionsByIndex,
          eventWeaponIds: choice.eventWeaponIds,
          friendlyAnchor: choice.friendlyAnchor,
        });
        checkStateBasedActions(state);
        return ok(state);
      }

      if (choice.kind === "modal") {
        // Rule 113 - exactly one option's effects resolve; nothing is paid.
        // A reorder tray may instead submit the controller's whole remaining
        // order at once; it resolves through the same placement as pick-by-pick.
        const triggerOrder = choice.triggerOrder;
        if (triggerOrder && command.orderedIds) {
          const ids = command.orderedIds;
          const mine = triggerOrder.batch.filter(
            (trigger) =>
              trigger.controller === choice.playerId &&
              !triggerOrder.orderedIds.includes(trigger.id),
          );
          const expected = new Set(mine.map((trigger) => trigger.id));
          if (
            ids.length !== expected.size ||
            new Set(ids).size !== expected.size ||
            ids.some((id) => !expected.has(id))
          )
            return fail(state, "Choose every remaining effect exactly once.");
          const seen = new Set<string>();
          for (const id of ids) {
            seen.add(id);
            const order = mine.find((trigger) => trigger.id === id)?.resolutionOrder;
            const blocked =
              order &&
              mine.some(
                (other) =>
                  !seen.has(other.id) &&
                  other.resolutionOrder?.groupId === order.groupId &&
                  other.resolutionOrder.index < order.index,
              );
            if (blocked) return fail(state, "That order conflicts with a fixed resolution order.");
          }
          state.pendingChoices.splice(index, 1);
          continueTriggerOrdering(state, {
            ...triggerOrder,
            orderedIds: [...triggerOrder.orderedIds, ...ids],
          });
          logMove(state, {
            type: "choice.ordering",
            message: `Simultaneous effects resolve in this order: ${ids
              .map((id) => choice.options.findIndex((option) => option.id === id) + 1)
              .join(" → ")}.`,
            public: true,
          });
          return ok(state);
        }
        if (!command.optionId) return fail(state, "An option id is required.");
        const option = choice.options.find((candidate) => candidate.id === command.optionId);
        if (!option) return fail(state, "That option is not part of this choice.");
        state.pendingChoices.splice(index, 1);
        if (choice.triggerMode) {
          resolveTriggerMode(
            state,
            choice.triggerMode.triggerId,
            choice.triggerMode.effectIndex,
            option.effects,
          );
          return ok(state);
        }
        if (choice.triggerOrder) {
          continueTriggerOrdering(state, {
            ...choice.triggerOrder,
            orderedIds: [...choice.triggerOrder.orderedIds, option.id],
          });
          return ok(state);
        }
        executeEffects(option.effects, {
          state,
          playerId: choice.playerId,
          sourceId: choice.sourceId,
          resolvedController: choice.resolvedController,
          declaredTargetIds: choice.declaredTargetIds,
          selectedCardIds: choice.selectedCardIds,
          friendlyAnchor: choice.friendlyAnchor,
          bindings: choice.bindings,
          initialAttackSnapshots: choice.initialAttackSnapshots,
          targetId: choice.targetId,
          eventCardId: choice.eventCardId,
          eventCardObjectVersion: choice.eventCardObjectVersion,
          eventSourceId: choice.eventSourceId,
          eventAmount: choice.eventAmount,
          answeredPlayInitialCost: choice.answeredPlayInitialCost,
          drawnAtPlay: choice.drawnAtPlay,
          xValue: choice.xValue,
          playCostTotal: choice.playCostTotal,
          paidResourceIds: choice.paidResourceIds,
          paidResourceColors: choice.paidResourceColors,
          playedFrom: choice.playedFrom,
          answeredStandbyId: choice.answeredStandbyId,
          answeredTargets: choice.answeredTargets,
          sourceObjectVersion: choice.sourceObjectVersion,
          sourceReferenceObjectVersion: choice.sourceReferenceObjectVersion,
          publicReveals: choice.publicReveals,
          sourceHostReference: choice.sourceHostReference,
          targetObjectVersions: choice.targetObjectVersions,
          targetObjectVersionsByIndex: choice.targetObjectVersionsByIndex,
          eventWeaponIds: choice.eventWeaponIds,
          hostTargetId: choice.hostTargetId,
          ...choice.damageContext,
        });
        checkStateBasedActions(state);
        return ok(state);
      }

      if (choice.kind === "count") {
        // "You may declare a number": the declaration resolves `then` with
        // the count readable as the chosenCount amount.
        const declared = Number(command.optionId);
        if (!Number.isInteger(declared) || declared < 0 || declared > choice.max) {
          return fail(state, `Declare a number between 0 and ${choice.max}.`);
        }
        state.pendingChoices.splice(index, 1);
        executeEffects(choice.then, {
          state,
          playerId: choice.playerId,
          sourceId: choice.sourceId,
          resolvedController: choice.resolvedController,
          declaredTargetIds: choice.declaredTargetIds,
          selectedCardIds: choice.selectedCardIds,
          friendlyAnchor: choice.friendlyAnchor,
          bindings: choice.bindings,
          initialAttackSnapshots: choice.initialAttackSnapshots,
          targetId: choice.targetId,
          eventCardId: choice.eventCardId,
          eventCardObjectVersion: choice.eventCardObjectVersion,
          eventSourceId: choice.eventSourceId,
          eventAmount: choice.eventAmount,
          answeredPlayInitialCost: choice.answeredPlayInitialCost,
          drawnAtPlay: choice.drawnAtPlay,
          xValue: choice.xValue,
          playCostTotal: choice.playCostTotal,
          paidResourceIds: choice.paidResourceIds,
          paidResourceColors: choice.paidResourceColors,
          playedFrom: choice.playedFrom,
          answeredStandbyId: choice.answeredStandbyId,
          answeredTargets: choice.answeredTargets,
          sourceObjectVersion: choice.sourceObjectVersion,
          sourceReferenceObjectVersion: choice.sourceReferenceObjectVersion,
          publicReveals: choice.publicReveals,
          sourceHostReference: choice.sourceHostReference,
          targetObjectVersions: choice.targetObjectVersions,
          targetObjectVersionsByIndex: choice.targetObjectVersionsByIndex,
          eventWeaponIds: choice.eventWeaponIds,
          hostTargetId: choice.hostTargetId,
          chosenCount: declared,
        });
        checkStateBasedActions(state);
        return ok(state);
      }

      if (choice.sharedPrevention) {
        const prevention = choice.sharedPrevention;
        const allocation = command.division ?? {};
        const entries = Object.entries(allocation);
        if (
          entries.some(
            ([id, amount]) =>
              !choice.candidates.includes(id) ||
              !Number.isInteger(amount) ||
              amount < 1 ||
              amount > (prevention.targetAmounts[id] ?? 0),
          )
        )
          return fail(
            state,
            "Prevention amounts must be positive integers within each recipient's damage.",
          );
        if (entries.reduce((sum, [, amount]) => sum + amount, 0) !== choice.total)
          return fail(state, `Allocate exactly ${choice.total} shared prevention.`);
        state.pendingChoices.splice(index, 1);
        executeEffects(
          [
            {
              ...prevention.damageEffect,
              sharedBarrierAllocations: {
                ...prevention.damageEffect.sharedBarrierAllocations,
                [prevention.barrierId]: { ...allocation },
              },
            },
          ],
          { ...prevention.damageContext, state },
        );
        return ok(state);
      }

      if (choice.sharedClashPrevention) {
        const prevention = choice.sharedClashPrevention;
        const division = command.division ?? {};
        const entries = Object.entries(division);
        if (
          entries.some(
            ([id, amount]) =>
              !choice.candidates.includes(id) ||
              !Number.isInteger(amount) ||
              amount < 1 ||
              amount > (prevention.amounts[id] ?? 0),
          )
        )
          return fail(
            state,
            "Prevention amounts must be positive integers within incoming damage.",
          );
        if (entries.reduce((sum, [, amount]) => sum + amount, 0) !== choice.total)
          return fail(state, `Allocate exactly ${choice.total} shared prevention.`);
        const resolution = state.clash?.damageResolution;
        if (!resolution || resolution.completed)
          return fail(state, "That damage batch is no longer pending.");
        if (prevention.targetId)
          (resolution.sharedBarrierAllocations[prevention.barrierId] ??= {})[prevention.targetId] =
            {
              ...division,
            };
        else resolution.sharedBarrierTargets[prevention.barrierId] = { ...division };
        state.pendingChoices.splice(index, 1);
        return ok(state);
      }

      if (choice.prevention) {
        const division = command.division ?? {};
        const entries = Object.entries(division);
        if (
          entries.some(
            ([sourceId, amount]) =>
              !choice.candidates.includes(sourceId) ||
              !Number.isInteger(amount) ||
              amount < 1 ||
              amount > (choice.prevention?.sourceAmounts[sourceId] ?? 0),
          )
        )
          return fail(
            state,
            "Prevention amounts must be positive integers within each source's damage.",
          );
        if (entries.reduce((sum, [, amount]) => sum + amount, 0) !== choice.total)
          return fail(
            state,
            `Allocate exactly ${choice.total} prevention among the damage sources.`,
          );
        const resolution = state.clash?.damageResolution;
        if (!resolution || resolution.completed)
          return fail(state, "That damage batch is no longer pending.");
        (resolution.barrierAllocations[choice.prevention.targetId] ??= {})[
          choice.prevention.barrierIndex
        ] = { ...division };
        state.pendingChoices.splice(index, 1);
        return ok(state);
      }

      const division = command.division ?? {};
      const entries = Object.entries(division);
      const total = entries.reduce((sum, [, amount]) => sum + amount, 0);
      if (entries.length > choice.maxTargets) {
        return fail(state, `Barrage can target at most ${choice.maxTargets} Clash cards.`);
      }
      for (const [targetId, amount] of entries) {
        if (!choice.candidates.includes(targetId)) {
          return fail(state, "Division targets must be Clash cards in the Clash Zone.");
        }
        if (!Number.isInteger(amount) || amount < 1) {
          return fail(state, "Each divided amount must be a positive integer (rule 601.1d).");
        }
      }
      if (total !== choice.total && total !== 0) {
        return fail(state, `Divided damage must total ${choice.total} (or be empty to decline).`);
      }
      state.pendingChoices.splice(index, 1);
      if (total > 0) {
        // Barrage is non-clash damage. Use the same replacement and prevention
        // engine as printed effects. Keep the remaining allocations across a choice.
        executeEffects(
          entries.map(([, amount], index) => ({
            type: "dealDamage",
            amount,
            damageType: "non-clash",
            target: {
              type: "declared",
              index,
              selector: { type: "card", zones: ["clash"], cardTypes: ["clash"] },
            },
          })),
          {
            state,
            playerId: choice.playerId,
            sourceId: choice.sourceId,
            resolvedController: choice.resolvedController,
            declaredTargetIds: entries.map(([id]) => id),
            selectedCardIds: choice.selectedCardIds,
          },
        );
      }
      checkStateBasedActions(state);
      return ok(state);
    }

    case "concede": {
      // Rule 104.3a - a player may concede at any time.
      loseGame(state, command.playerId, "concede");
      return ok(state);
    }
  }
}

/** Match each distinct payment card to one requirement, regardless of selection order. */
function matchAlternatePayments(
  state: MatchState,
  payments: NonNullable<
    Extract<AcCardDefinition, { cardType: "clash" }>["alternateCost"]
  >["payments"],
  playerId: PlayerId,
  cardIds: readonly string[],
): { cardId: string; destination: "oblivion" | "hand" }[] | null {
  const requirements = payments.flatMap((payment) =>
    Array.from({ length: payment.amount }, () => payment),
  );
  if (requirements.length !== cardIds.length || new Set(cardIds).size !== cardIds.length)
    return null;
  const assign = (
    index: number,
    remaining: readonly string[],
  ): { cardId: string; destination: "oblivion" | "hand" }[] | null => {
    if (index === requirements.length) return [];
    const requirement = requirements[index];
    for (const cardId of remaining) {
      const card = state.cards[cardId];
      if (
        !card ||
        card.controller !== playerId ||
        card.zone !== "clash" ||
        (requirement.destination === "oblivion" && !canSendToOblivion(state, cardId)) ||
        !matchesCardSelector(state, requirement.target, card, playerId)
      )
        continue;
      const rest = assign(
        index + 1,
        remaining.filter((id) => id !== cardId),
      );
      if (rest) return [{ cardId, destination: requirement.destination }, ...rest];
    }
    return null;
  };
  return assign(0, cardIds);
}

type AlternatePayment = { cardId: string; destination: "hand" | "oblivion" };
function alternatePaymentPlan(
  state: MatchState,
  definition: AcCardDefinition,
  playerId: PlayerId,
  ids: readonly string[] = [],
): AlternatePayment[] | string {
  if (!ids.length) return [];
  if (definition.cardType !== "clash" || !definition.alternateCost)
    return "That card has no alternate cost.";
  return (
    matchAlternatePayments(state, definition.alternateCost.payments, playerId, ids) ??
    "Declare distinct Clash cards that meet every alternate cost requirement."
  );
}

function payAlternateCards(
  state: MatchState,
  playerId: PlayerId,
  plan: readonly AlternatePayment[],
): void {
  if (!plan.length) return;
  const sent = plan.filter((p) => p.destination === "oblivion").map((p) => p.cardId);
  // 704.35c. Capture every participant before the first Synthoria grant leaves play.
  if (sent.length) sendCardsToOblivionSimultaneously(state, sent, playerId);
  for (const { cardId, destination } of plan) {
    if (destination === "hand") moveCardToZone(state, cardId, "hand", playerId, "move");
    logMove(state, {
      playerId,
      type: "cost.alternate",
      message: `${getDefinition(state, cardId).name} is ${destination === "hand" ? "returned to hand" : "sent to Oblivion"} as an alternate cost.`,
      public: true,
    });
  }
}

function playClashBuff(
  state: MatchState,
  playerId: PlayerId,
  cardId: string,
  targetId: string | undefined,
  xValue?: number,
  targetIds?: readonly string[],
  modeIndex?: number,
  modeIndices?: readonly number[],
  sendCostIds: readonly string[] = [],
  declineSelfCostReduction = false,
  discardIds: readonly string[] = [],
  resourcePayment?: readonly AcResourcePayment[],
  previewPayment = false,
  declinedConditionalDiscounts: readonly number[] = [],
  selfCostReductionCount?: number,
  manifest?: true,
  manifestCardIds?: readonly string[],
  manifestIndex?: number,
  declineZeroCost?: boolean,
): CommandResult {
  const clash = state.clash;
  if (state.phase.name !== "clash" || !clash) {
    return fail(state, "Clash Buffs can only be played during a Clash (rule 306.3).");
  }
  if (clash.attackNegated) {
    return fail(state, "The attack was negated.");
  }
  if (
    state.cards[state.players[playerId].contenderId].temporaryMods.some(
      (mod) => mod.preventClashBuffs,
    ) ||
    activeStaticAbilities(state).some(
      (view) =>
        view.ability.preventClashBuffs ||
        (view.ability.preventOpponentClashBuffs && view.source.controller !== playerId),
    )
  )
    return fail(state, "A card effect prevents playing Clash Buffs (rule 101.2).");
  const isAttackerStep =
    clash.step === "attackerBuff" && playerId === state.activePlayer && !clash.attackerBuffPlayed;
  const isDefenderStep =
    clash.step === "defenderBuff" &&
    playerId === opponentOf(state.activePlayer) &&
    !clash.defenderBuffPlayed;
  if (!isAttackerStep && !isDefenderStep) {
    return fail(
      state,
      "It is not your Clash Buff step, or you already played one (rule 504.2d-e).",
    );
  }
  const definition = getDefinition(state, cardId);
  const nameError = nameRestrictionError(state, definition.id, playerId);
  if (nameError) return fail(state, nameError);
  for (const view of activeStaticAbilities(state)) {
    const limit = view.ability.playLimit;
    if (
      !limit ||
      (limit.controller === "friendly" && view.source.controller !== playerId) ||
      (limit.cardTypes && !limit.cardTypes.includes(definition.cardType)) ||
      (limit.names && !limitNamesMatch(limit.names, definition.name))
    )
      continue;
    if (playLimitCount(state, playerId, definition.cardType, limit.names) >= limit.amount)
      return fail(
        state,
        `A play limit prevents playing another ${definition.cardType} card this turn.`,
      );
  }
  const declaredTargets = declaredTargetsFor(
    state,
    definition,
    playerId,
    cardId,
    targetId,
    targetIds,
    xValue,
  );
  if (typeof declaredTargets === "string") return fail(state, declaredTargets);
  // Rule 306.5 - only one Clash Buff can target a given card/Contender per turn.
  if (declaredTargets?.some((id) => state.buffedTargetsThisTurn[id]))
    return fail(state, "A declared target already received a Clash Buff this turn (rule 306.5).");
  if (targetId && state.buffedTargetsThisTurn[targetId]) {
    return fail(state, "That target already received a Clash Buff this turn (rule 306.5).");
  }
  let selectedEffects: readonly AcEffect[] | undefined;
  if (definition.cardType === "action") {
    const mode = declaredMode(state, definition, cardId, modeIndex, modeIndices);
    if (typeof mode === "string") return fail(state, mode);
    selectedEffects = mode.effects;
    const chosenError = chosenTargetsError(
      state,
      mode.effects,
      playerId,
      cardId,
      targetId,
      targetIds,
      xValue,
    );
    if (chosenError) return fail(state, chosenError);
  }
  const declared = declaredCost(definition, xValue);
  if (typeof declared === "string") return fail(state, declared);
  const free = zeroCostPayment(state, playerId, definition, declineZeroCost, xValue, !!manifest);
  if (typeof free === "string") return fail(state, free);
  let cost = applySelfCostReduction(
    state,
    applyPlayCostReductions(
      state,
      applyPlayCostIncreases(state, manifest || free ? { total: 0 } : declared, cardId),
      definition,
      playerId,
      cardId,
    ),
    definition,
    playerId,
    cardId,
    declineSelfCostReduction,
    declinedConditionalDiscounts,
    selfCostReductionCount,
  );
  if (
    !discardPlayCostValid(state, definition, discardIds, definition.additionalDiscard ?? 0) ||
    new Set(discardIds).size !== discardIds.length ||
    discardIds.some((id) => id === cardId || !inHand(state, id, playerId))
  )
    return fail(state, "Declare legal cards to discard as the additional play cost.");
  cost = applyDiscardPlayDiscount(cost, definition, discardIds.length);
  const sendError = additionalSendError(state, definition, playerId, cardId, sendCostIds);
  if (sendError) return fail(state, sendError);
  cost = permittedPaymentCost(state, cardId, playerId, cost);
  cost = applyTargetingCost(
    state,
    playerId,
    cost,
    selectedEffects ?? [],
    declaredTargets,
    targetId,
    targetIds,
  );
  if (definition.cardType === "action" && definition.distinctColorPayment)
    cost = { ...cost, distinctColors: true };
  if (previewPayment) return { success: true, state, resourceCost: cost };
  if (!cost.distinctColors && !canPayCost(state, playerId, cost)) {
    return fail(state, "You don't have enough ready resources to pay the cost.");
  }
  const declaredVersions = targetObjectVersions(state, [
    ...(targetId ? [targetId] : []),
    ...(targetIds ?? []),
    ...(declaredTargets ?? []),
  ]);
  const payment = payCostWithColors(state, playerId, cost, resourcePayment, cardId);
  if (typeof payment === "string") return fail(state, payment);
  if (manifest) payManifest(state, playerId, cardId, manifestCardIds, manifestIndex);
  consumeNextReduction(state, definition, playerId, "play");
  payAdditionalSend(state, playerId, sendCostIds);
  executeEffects([{ type: "discardSelected" }], {
    state,
    playerId,
    sourceId: cardId,
    selectedCardIds: discardIds,
  });
  if (isAttackerStep) clash.attackerBuffPlayed = true;
  else clash.defenderBuffPlayed = true;
  if (targetId) state.buffedTargetsThisTurn[targetId] = true;
  for (const id of declaredTargets ?? []) state.buffedTargetsThisTurn[id] = true;

  // Rules 306.7 and 114.1b: declaration creates a Counter - Play window.
  const playedFrom = state.cards[cardId].zone;
  moveCardToZone(state, cardId, "standby");
  enterStandby(state, {
    id: `standby-${state.nextStandbyNumber++}`,
    controller: playerId,
    playedFrom,
    cardId,
    drawnAtPlay: state.drawnThisTurn[playerId],
    playCostTotal: cost.total,
    paidResourceIds: payment.ids,
    paidResourceColors: payment.colors,
    sourceObjectVersion: state.cards[cardId].objectVersion ?? 0,
    targetObjectVersions: declaredVersions,
    modeIndex,
    modeIndices,
    ...(modeIndices ? { effects: selectedEffects } : {}),
    targetId,
    declaredTargetIds: [...(targetId ? [targetId] : []), ...(targetIds ?? [])],
    selectedCardIds: declaredTargets,
    xValue,
  });
  state.responseWindow = { openFor: opponentOf(playerId), kind: "counter-play" };
  recordCardPlayed(state, cardId, playerId);
  logMove(state, {
    playerId,
    type: "clash.buff",
    message: `${state.players[playerId].name} plays ${definition.name}.`,
    public: true,
  });
  checkStateBasedActions(state);
  checkClashIntegrity(state);
  return ok(state);
}

export { resolveClashDamage };
