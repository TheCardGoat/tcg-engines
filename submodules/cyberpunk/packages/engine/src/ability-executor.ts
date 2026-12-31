/**
 * Processes triggered abilities that fire in response to game events.
 *
 * Handles:
 *  - firstTimeEachTurn limits
 *  - Binding resolution (auto-select first valid target)
 *  - Optional effects (auto-execute when a target is available)
 *  - Conditional effects (evaluate conditions before executing)
 */

import type { Ability, Condition, Effect } from "@tcg/cyberpunk-types";
import type { MatchState } from "./types/match-state.ts";
import type { Operations } from "./operations/index.ts";
import type { GameEvent } from "./types/game-events.ts";
import type { CardInstanceId, PlayerId } from "./types/branded.ts";
import { matchTriggers } from "./triggers/index.ts";
import {
  resolveTarget,
  evaluateCondition,
  cardMatchesPerCardPredicates,
  cardTargetNeedsSelection,
  defeatedCardMatchesFilter,
} from "./effects/target-resolver.ts";
import { resolveEffect } from "./effects/handlers/index.ts";
import type { ResolutionContext } from "./effects/target-resolver.ts";
import { defOf } from "./state/lookups.ts";
import { getEffectivePower } from "./active-effects/index.ts";
import {
  abilityCostBindingId,
  abilityEddieCost,
  availableEddiesAfterAbilityCosts,
  canPayAbilityEddieCosts,
  canSpendSelectedEddies,
  reservedLegendIdsForAbilityCosts,
} from "./moves/eddie-resources.ts";
import { computeEffectiveCost } from "./moves/compute-effective-cost.ts";
import { assertNever } from "./types/exhaustive.ts";
import { privateField } from "./logging/private-field.ts";
import { effectLogName } from "./logging/effect-name.ts";
import { buildEffectTargetActionLogDetails } from "./logging/effect-target.ts";
import { maybeEndAttackIfParticipantsLeft } from "./moves/end-attack.ts";
import { resolveEndOfTurnDefeats } from "./moves/resolve-attack.ts";
import { hasValidGigCopyPair } from "./effects/gig-copy-selection.ts";
import {
  bottomDeckCardsSimultaneously,
  topDeckCardsSimultaneously,
} from "./effects/bottom-deck.ts";

type AbilityCost = NonNullable<Ability["costs"]>[number];
type AbilityExecutionStatus = "resolved" | "suspended";

export function processEventTriggers(
  event: GameEvent,
  state: MatchState,
  operations: Operations,
): void {
  enqueueEventTriggers(event, state, operations);
  continueTriggerResolution(state, operations);
}

export function processCardSpentEventsSince(
  eventsBeforeSpend: number,
  state: MatchState,
  operations: Operations,
): void {
  enqueueCardSpentEventsSince(eventsBeforeSpend, state, operations);
  continueTriggerResolution(state, operations);
}

export function enqueueCardSpentEventsSince(
  eventsBeforeSpend: number,
  state: MatchState,
  operations: Operations,
  deferEffectConditions = false,
): void {
  for (const event of operations.event.getEmittedEvents().slice(eventsBeforeSpend)) {
    if (event.type === "cardSpent") {
      enqueueEventTriggers(event, state, operations, false, deferEffectConditions);
    }
  }
}

/** CR 11.21.2.1: spend and ATTACK effects enter pending together. */
export function processAttackDeclarationTriggers(
  eventsBeforeSpend: number,
  attackDeclaredEvent: Extract<GameEvent, { type: "attackDeclared" }>,
  state: MatchState,
  operations: Operations,
): void {
  enqueueCardSpentEventsSince(eventsBeforeSpend, state, operations, true);
  enqueueEventTriggers(attackDeclaredEvent, state, operations, false, true);
  continueTriggerResolution(state, operations);
}

function enqueueTriggerEventsSince(
  eventsBefore: number,
  state: MatchState,
  operations: Operations,
): void {
  for (const event of operations.event.getEmittedEvents().slice(eventsBefore)) {
    if (
      event.type === "gigStolen" ||
      event.type === "gigDieRolled" ||
      event.type === "gigValueChanged" ||
      event.type === "gigsSwapped" ||
      event.type === "legendFlipped" ||
      event.type === "legendCalled" ||
      event.type === "cardPlayed" ||
      event.type === "cardSpent" ||
      // CR 11.19.2 — [Defeated] enters pending when the Unit moves to trash,
      // no matter what defeated it (combat enqueues its own cardDefeated
      // events in resolve-attack; effect defeats rely on this loop).
      event.type === "cardDefeated"
    ) {
      enqueueEventTriggers(event, state, operations);
    }
  }
}

export function enqueueEventTriggers(
  event: GameEvent,
  state: MatchState,
  operations: Operations,
  afterRollReplacement = false,
  deferEffectConditions = false,
): void {
  const matches = matchTriggers(event, state);
  const hasRollReplacement =
    event.type === "gigDieRolled" &&
    event.origin === "gainGig" &&
    matches.some(
      (match) =>
        match.ability.timing === "gigRollReplacement" &&
        passesEventFilter(event, match.ability, state, match.playerId, match.cardId),
    );

  for (const match of matches) {
    const { cardId, playerId, ability, abilityIndex } = match;
    if (hasRollReplacement) {
      // The first result is provisional. Other triggers observe only the kept
      // result or the replacement roll, never both (CR 10.25–10.26).
      if (afterRollReplacement === (ability.timing === "gigRollReplacement")) continue;
    }
    const matchedEvents: GameEvent[] =
      event.type === "gigStolen" &&
      ability.trigger?.trigger === "event" &&
      ability.trigger.event.event === "gigStolen" &&
      ability.trigger.event.perGig === true &&
      event.dieIds?.length
        ? event.dieIds.map((dieId) => ({ ...event, dieId, dieIds: [dieId] }))
        : [event];

    for (const matchedEvent of matchedEvents) {
      const contextTargets = buildContextTargets(matchedEvent);

      if (!passesEventFilter(matchedEvent, ability, state, playerId, cardId)) continue;

      // "First time" refers to the turn, including events before this source
      // entered play (Steel Dragon, Embracing Destruction, and Jackie FAQs).
      if (
        ability.trigger?.trigger === "event" &&
        ability.limits?.includes("firstTimeEachTurn") &&
        !state.G.turnMetadata.legacyFirstTimeLimitsUntilNextTurn &&
        state.G.turnMetadata.firstTimeEventsThisTurn.some(
          ({ event: earlierEvent, card, steal }) => {
            if (earlierEvent.type !== matchedEvent.type) return false;
            const historicalState = card
              ? {
                  ...state,
                  G: {
                    ...state.G,
                    cardIndex: { ...state.G.cardIndex, [card.instanceId]: card },
                    gigDice: steal ? { ...state.G.gigDice, ...steal.dice } : state.G.gigDice,
                  },
                }
              : state;
            return passesEventFilter(
              earlierEvent,
              ability,
              historicalState,
              playerId,
              cardId,
              steal?.sourcePower,
            );
          },
        )
      ) {
        continue;
      }

      const boundTargets = resolveBindings(ability, state, cardId, playerId, contextTargets);

      // Skip ability if any required non-selectable binding has no valid targets.
      // Selectable bindings are checked later in resumeCurrentTrigger so that a
      // mandatory ability resolves as much as possible when one of several
      // bindings is unavailable (CR 2.4), while optional triggers with no legal
      // choice remain filtered here.
      if (ability.bindings && ability.kind !== "triggered") {
        const allSatisfied = ability.bindings.every((binding) => {
          if (isSelectableBinding(binding)) {
            const targets = resolveTarget(binding.target, {
              state,
              sourceCardId: cardId,
              sourcePlayerId: playerId,
              abilityIndex,
              contextTargets,
              boundTargets,
            });
            const min = getSelection(binding.target)?.min ?? 1;
            if (targets.length < min) {
              return (
                ability.allowEmptyTargets === true || !isOptionalTrigger(state, cardId, ability)
              );
            }
            return true;
          }
          return (boundTargets[binding.id]?.length ?? 0) > 0;
        });
        if (!allSatisfied) {
          emitNoValidTargetsLog(
            cardId,
            playerId,
            ability,
            {
              state,
              sourceCardId: cardId,
              sourcePlayerId: playerId,
              abilityIndex,
              contextTargets,
              boundTargets,
            },
            operations,
          );
          continue;
        }
      }

      const ctx: ResolutionContext = {
        state,
        sourceCardId: cardId,
        sourcePlayerId: playerId,
        abilityIndex,
        contextTargets,
        boundTargets,
      };

      if (
        ability.kind !== "triggered" &&
        ability.conditions?.length &&
        !ability.conditions.every((c) => evaluateCondition(c, ctx))
      ) {
        continue;
      }

      if (
        ability.kind !== "triggered" &&
        !abilityHasApplicableEffects(ability, ctx, deferEffectConditions)
      ) {
        continue;
      }

      if (!canPayAbilityCosts(ability, ctx)) {
        continue;
      }

      if (!abilityHasRequiredEffectTargets(ability, ctx)) {
        // For mandatory abilities with no valid targets, enqueue them so they
        // can auto-drain in resumeCurrentTrigger.
      }

      const order = state.G.turnMetadata.nextTriggerId++;
      const id = `trigger-${order}`;
      state.G.turnMetadata.triggerQueue.push({
        kind: "authored",
        id,
        sourceCardId: cardId,
        sourcePlayerId: playerId,
        abilityIndex,
        abilityText: ability.text,
        optional: isOptionalTrigger(state, cardId, ability),
        event: matchedEvent,
        contextTargets,
        boundTargets,
        order,
      });
      operations.event.emit({
        type: "effectTriggered",
        sourceCardId: cardId,
        effectType: ability.trigger?.trigger ?? "event",
        playerId,
      });
    }
  }
  if (
    event.type === "cardDefeated" ||
    event.type === "cardPlayed" ||
    event.type === "attackDeclared" ||
    event.type === "gigStolen"
  ) {
    const id =
      event.type === "attackDeclared"
        ? event.attackerId
        : event.type === "gigStolen"
          ? event.sourceCardId
          : event.cardId;
    const card = id ? state.G.cardIndex[id] : undefined;
    const steal =
      event.type === "gigStolen" && card
        ? {
            sourcePower: getEffectivePower(state, card.instanceId),
            dice: Object.fromEntries(
              (event.dieIds ?? [event.dieId]).map((dieId) => [
                dieId,
                { ...state.G.gigDice[dieId]! },
              ]),
            ),
          }
        : undefined;
    state.G.turnMetadata.firstTimeEventsThisTurn.push({
      event,
      steal,
      card: card
        ? { ...card, meta: { ...card.meta, attachedGearIds: [...card.meta.attachedGearIds] } }
        : undefined,
    });
  }
}

export function continueTriggerResolution(state: MatchState, operations: Operations): void {
  if (state.G.turnMetadata.pendingChoice || state.G.turnMetadata.currentTrigger) return;

  while (!state.G.turnMetadata.pendingChoice && !state.G.turnMetadata.currentTrigger) {
    const queue = state.G.turnMetadata.triggerQueue;
    // A Program is outside game areas until its own play effects finish.
    // Its destination replacement is applied before unrelated pending effects.
    finishResolvedPrograms(state, operations, queue);
    if (queue.length === 0) {
      if (resolveAfterTriggerDelayedEffects(state, operations)) {
        continue;
      }
      maybeEndAttackIfParticipantsLeft(state, operations);
      return;
    }

    const pendingIds = new Set(queue.map((t) => t.id));
    const eligible = queue.filter((t) => !t.waitForTriggerIds?.some((id) => pendingIds.has(id)));
    // Playing a Program includes resolving its own effects before effects
    // triggered by its play become eligible (CR 4.14 and 4.14.2).
    const programEffects = eligible.filter(
      (trigger) =>
        trigger.event.type === "cardPlayed" &&
        trigger.event.cardId === trigger.sourceCardId &&
        state.G.cardIndex[trigger.sourceCardId]?.zone === "resolving",
    );
    const eligibleQueue = programEffects.length > 0 ? programEffects : eligible;
    const earliest = [...eligibleQueue].sort((a, b) => a.order - b.order)[0];
    if (!earliest) throw new Error("Trigger dependencies cannot form a cycle");
    const controllerId =
      earliest.event.type === "turnEnded" &&
      eligibleQueue.some((t) => t.sourcePlayerId === state.G.turnMetadata.activePlayerId)
        ? state.G.turnMetadata.activePlayerId
        : earliest.sourcePlayerId;
    const controllerTriggers = eligibleQueue
      .filter((trigger) => trigger.sourcePlayerId === controllerId)
      .sort((a, b) => a.order - b.order);

    const rollReplacements = controllerTriggers.filter((trigger) => {
      const source = state.G.cardIndex[trigger.sourceCardId as string];
      return (
        trigger.kind === "authored" &&
        source &&
        getAbility(source, trigger.abilityIndex)?.timing === "gigRollReplacement"
      );
    });
    if (rollReplacements.length === 1) {
      resolveQueuedTrigger(rollReplacements[0]!.id, state, operations, { auto: true });
      continue;
    }

    const onlyTrigger = controllerTriggers.length === 1 ? controllerTriggers[0] : undefined;
    const onlySource = onlyTrigger
      ? state.G.cardIndex[onlyTrigger.sourceCardId as string]
      : undefined;
    const onlyAbility =
      onlyTrigger?.kind === "authored" && onlySource
        ? getAbility(onlySource, onlyTrigger.abilityIndex)
        : undefined;
    if (
      controllerTriggers.length > 1 ||
      (controllerTriggers.some((trigger) => trigger.optional) &&
        onlyAbility?.timing !== "gigRollReplacement")
    ) {
      const options = controllerTriggers.map((trigger) => {
        const card = state.G.cardIndex[trigger.sourceCardId as string];
        const cardName = card ? defOf(card).displayName : "Unknown card";
        return {
          triggerId: trigger.id,
          sourceCardId: trigger.sourceCardId,
          sourcePlayerId: trigger.sourcePlayerId,
          ...(trigger.kind === "authored" ? { abilityIndex: trigger.abilityIndex } : {}),
          abilityText: trigger.abilityText,
          cardName,
          optional: trigger.optional,
        };
      });

      if (options.length > 1) {
        operations.event.emit({
          type: "actionLog",
          messageKey: "trigger.orderPending",
          params: {
            triggerCount: options.length,
            triggerNames: options.map((option) => option.cardName).join(" | "),
            triggerIds: options.map((option) => option.triggerId),
            sourceCardIds: options.map((option) => option.sourceCardId as string),
            abilityIndexes: options.map((option) =>
              option.abilityIndex === undefined ? "" : String(option.abilityIndex),
            ),
          },
          playerId: controllerId,
          category: "trigger",
          cardIds: options.map((option) => option.sourceCardId as string),
        });
      }

      operations.game.setPendingChoice({
        type: "chooseTrigger",
        chooserId: controllerId,
        effectId: "",
        payload: {
          canPass: controllerTriggers.some((trigger) => trigger.optional),
          options,
        },
      });
      return;
    }

    resolveQueuedTrigger(controllerTriggers[0]!.id, state, operations, { auto: true });
  }
}

function finishResolvedPrograms(
  state: MatchState,
  operations: Operations,
  queue: readonly import("./types/match-state.ts").QueuedTrigger[],
): void {
  for (const player of Object.values(state.G.players)) {
    const resolving = player.zones.resolving?.slice() ?? [];
    for (const cardId of resolving) {
      const ownPlayPending = queue.some(
        (trigger) =>
          trigger.sourceCardId === cardId &&
          trigger.event.type === "cardPlayed" &&
          trigger.event.cardId === cardId,
      );
      if (ownPlayPending) continue;
      const card = state.G.cardIndex[cardId as string];
      if (!card) continue;
      if (card.meta.programAfterResolve === "deckTop") {
        topDeckCardsSimultaneously([cardId], state, operations);
      } else if (card.meta.programAfterResolve === "deckBottom") {
        bottomDeckCardsSimultaneously([cardId], state, operations);
      } else {
        operations.zone.moveCard(cardId, "trash", card.ownerId);
      }
    }
  }
}

function resolveAfterTriggerDelayedEffects(state: MatchState, operations: Operations): boolean {
  const bagEntries = state.G.effectBag.filter(
    (entry) => entry.delayedTiming === "afterTriggerResolution",
  );
  if (bagEntries.length === 0) return false;

  for (const entry of bagEntries) {
    if (!entry.delayedEffects) {
      operations.game.removeBagEntry(entry.id);
      continue;
    }

    const ctx: ResolutionContext = {
      state,
      sourceCardId: entry.sourceCardId as CardInstanceId,
      sourcePlayerId: entry.sourcePlayerId as PlayerId,
      abilityIndex: -1,
      contextTargets: {},
      boundTargets: (entry.resolvedBindings ?? {}) as Record<string, string[]>,
    };
    executeAbilityEffects(entry.delayedEffects, ctx, operations);
    operations.game.removeBagEntry(entry.id);

    if (
      state.G.turnMetadata.pendingChoice ||
      state.G.turnMetadata.currentTrigger ||
      state.G.turnMetadata.triggerQueue.length > 0
    ) {
      return true;
    }
  }

  return true;
}

export function passOptionalTriggers(
  state: MatchState,
  operations: Operations,
  playerId: PlayerId,
): void {
  const before = state.G.turnMetadata.triggerQueue.length;
  state.G.turnMetadata.triggerQueue = state.G.turnMetadata.triggerQueue.filter(
    (trigger) => trigger.sourcePlayerId !== playerId || !trigger.optional,
  );
  operations.game.setPendingChoice(undefined);
  if (state.G.turnMetadata.triggerQueue.length !== before) {
    continueTriggerResolution(state, operations);
  }
}

export function resolveQueuedTrigger(
  triggerId: string,
  state: MatchState,
  operations: Operations,
  opts: { auto?: boolean } = {},
): void {
  if (state.G.turnMetadata.currentTrigger) return;
  const index = state.G.turnMetadata.triggerQueue.findIndex((trigger) => trigger.id === triggerId);
  if (index === -1) return;
  const pendingChoice = state.G.turnMetadata.pendingChoice;
  const orderedOptions =
    !opts.auto &&
    pendingChoice?.type === "chooseTrigger" &&
    pendingChoice.payload.options.length > 1
      ? pendingChoice.payload.options
      : undefined;
  const [queued] = state.G.turnMetadata.triggerQueue.splice(index, 1);
  if (!queued) return;

  const card = state.G.cardIndex[queued.sourceCardId as string];
  const ability =
    queued.kind === "authored" && card ? getAbility(card, queued.abilityIndex) : undefined;

  // `firstTimeEachTurn`: a given ability may START at most once per turn.
  // Record at dequeue time (the single point a queued trigger becomes the
  // in-progress currentTrigger) so a mid-resolution suspension/resume does
  // not re-trigger this check and abort the remaining effects of the same
  // firing (e.g. an adjustGig value choice followed by a conditional draw).
  if (queued.kind === "authored" && ability?.limits?.includes("firstTimeEachTurn")) {
    const alreadyFired = state.G.turnMetadata.abilityFiredThisTurn.some(
      (e) => e.cardId === queued.sourceCardId && e.abilityIndex === queued.abilityIndex,
    );
    if (alreadyFired) {
      operations.game.setPendingChoice(undefined);
      continueTriggerResolution(state, operations);
      return;
    }
    state.G.turnMetadata.abilityFiredThisTurn.push({
      cardId: queued.sourceCardId,
      abilityIndex: queued.abilityIndex,
    });
  }

  state.G.turnMetadata.currentTrigger = { ...queued, nextEffectIndex: 0 };
  operations.game.setPendingChoice(undefined);

  const cardName = card ? defOf(card).displayName : "Unknown card";
  if (orderedOptions) {
    const remainingOptions = orderedOptions.filter((option) => option.triggerId !== triggerId);
    operations.event.emit({
      type: "actionLog",
      messageKey: "trigger.orderSelected",
      params: {
        selectedTriggerId: queued.id,
        selectedSourceCardId: queued.sourceCardId as string,
        ...(queued.kind === "authored" ? { selectedAbilityIndex: queued.abilityIndex } : {}),
        cardName,
        abilityText: queued.abilityText,
        remainingCount: remainingOptions.length,
        remainingTriggerNames:
          remainingOptions.map((option) => option.cardName).join(" | ") || "none",
        remainingTriggerIds: remainingOptions.map((option) => option.triggerId),
        remainingSourceCardIds: remainingOptions.map((option) => option.sourceCardId as string),
        remainingAbilityIndexes: remainingOptions.map((option) =>
          option.abilityIndex === undefined ? "" : String(option.abilityIndex),
        ),
      },
      playerId: queued.sourcePlayerId,
      category: "trigger",
      cardIds: orderedOptions.map((option) => option.sourceCardId as string),
    });
  }
  operations.event.emit({
    type: "actionLog",
    messageKey: opts.auto ? "trigger.autoResolved" : "trigger.resolved",
    params: {
      cardName,
      abilityText: queued.abilityText,
      hasDrawEffect: ability && hasDrawEffect(ability.effects) ? 1 : 0,
    },
    playerId: queued.sourcePlayerId,
    category: "trigger",
    cardIds: [queued.sourceCardId as string],
  });

  resumeCurrentTrigger(state, operations);
}

export function isPlayerActivatedResolution(trigger: { event: GameEvent }): boolean {
  return (
    trigger.event.type === "actionLog" &&
    (trigger.event.messageKey === "move.activateAbility" ||
      trigger.event.messageKey === "move.activateAbility.attached")
  );
}

/** Drop the in-progress ability and continue any remaining queued triggers. */
export function abandonCurrentTrigger(state: MatchState, operations: Operations): void {
  operations.game.setPendingChoice(undefined);
  state.G.turnMetadata.currentTrigger = undefined;
  continueTriggerResolution(state, operations);
}

export function resumeCurrentTrigger(state: MatchState, operations: Operations): void {
  const current = state.G.turnMetadata.currentTrigger;
  if (!current) {
    continueTriggerResolution(state, operations);
    return;
  }

  if (current.kind === "delayed") {
    if (current.resolution.kind === "endOfTurnDefeat") {
      // The defeat sequence owns any subsequent replacement choice. Consume
      // this trigger once, even if a replacement keeps the Unit in play.
      state.G.turnMetadata.currentTrigger = undefined;
      const { targetCardId } = current.resolution;
      if (state.G.cardIndex[targetCardId]?.zone === "field") {
        resolveEndOfTurnDefeats(state, operations, [targetCardId]);
      }
      continueTriggerResolution(state, operations);
      return;
    }
    if (current.resolution.kind === "fightProtection") {
      const attack = state.G.attackState;
      if (attack?.step === "fightResult") {
        if (!attack.fightResolution.protectedCardIds.includes(current.resolution.protectedCardId)) {
          attack.fightResolution.protectedCardIds.push(current.resolution.protectedCardId);
        }
        const source = state.G.cardIndex[current.sourceCardId as string];
        attack.fightResolution.preventionSourceCardNames.push(
          source ? defOf(source).displayName || defOf(source).name : "Unknown card",
        );
      }
    } else {
      const ctx: ResolutionContext = {
        state,
        sourceCardId: current.sourceCardId,
        sourcePlayerId: current.sourcePlayerId,
        abilityIndex: current.sourceAbilityIndex,
        contextTargets: current.contextTargets,
        boundTargets: current.boundTargets,
      };
      if (current.continuation) {
        const status = executeAbilityEffects(
          current.continuation.effects,
          ctx,
          operations,
          current.continuation.nextIndex,
          { nested: true },
        );
        if (status === "suspended") return;
        current.continuation = undefined;
      }
      const status = executeAbilityEffects(
        current.resolution.effects,
        ctx,
        operations,
        current.nextEffectIndex,
      );
      if (status === "suspended") return;
    }
    state.G.turnMetadata.currentTrigger = undefined;
    continueTriggerResolution(state, operations);
    return;
  }

  const card = state.G.cardIndex[current.sourceCardId as string];
  if (!card) {
    emitResolutionFailedLog(state, current, "the source card is no longer available", operations);
    state.G.turnMetadata.currentTrigger = undefined;
    continueTriggerResolution(state, operations);
    return;
  }
  const ability = getAbility(card, current.abilityIndex);
  if (!ability) {
    emitResolutionFailedLog(state, current, "the ability is no longer available", operations);
    state.G.turnMetadata.currentTrigger = undefined;
    continueTriggerResolution(state, operations);
    return;
  }

  // A triggered effect can gain legal targets while it is pending. Preserve
  // bindings already captured from its event and fill missing ones at resolution.
  if (ability.kind === "triggered" && !current.conditionsChecked) {
    const refreshed = resolveBindings(
      ability,
      state,
      current.sourceCardId,
      current.sourcePlayerId,
      current.contextTargets,
    );
    for (const [id, targets] of Object.entries(refreshed)) {
      current.boundTargets[id] ??= targets;
    }
  }
  const ctx: ResolutionContext = {
    state,
    sourceCardId: current.sourceCardId,
    sourcePlayerId: current.sourcePlayerId,
    abilityIndex: current.abilityIndex,
    contextTargets: current.contextTargets,
    boundTargets: current.boundTargets,
    ...(current.event.type === "cardDefeated" &&
    current.event.cardId === current.sourceCardId &&
    ability.trigger?.trigger === "defeated"
      ? { defeatedSourceSnapshot: current.event.snapshot }
      : {}),
    ...(current.event.type === "cardDefeated" &&
    current.event.cardId === current.sourceCardId &&
    current.event.hostId &&
    current.event.hostSnapshot &&
    ability.trigger?.trigger === "defeated" &&
    ability.source?.selector === "host"
      ? { defeatedHostSnapshot: { id: current.event.hostId, snapshot: current.event.hostSnapshot } }
      : {}),
  };

  // CR 10.16.1.1: conditions outside the trigger are checked only when
  // the pending effect starts to resolve. Do not recheck after a choice
  // suspends the same effect.
  if (ability.kind === "triggered" && !current.conditionsChecked) {
    current.conditionsChecked = true;
    if (ability.conditions?.some((condition) => !evaluateCondition(condition, ctx))) {
      state.G.turnMetadata.currentTrigger = undefined;
      continueTriggerResolution(state, operations);
      return;
    }
  }

  if (!current.costsPaid && !canPayAbilityCosts(ability, ctx)) {
    emitResolutionFailedLog(state, current, "its activation costs could not be paid", operations);
    state.G.turnMetadata.currentTrigger = undefined;
    continueTriggerResolution(state, operations);
    return;
  }

  if (!current.costsPaid && current.paymentSourceIds !== undefined) {
    const cost = abilityEddieCost(
      ability,
      state,
      current.sourceCardId,
      current.sourcePlayerId,
      current.boundTargets,
    );
    const reserved = new Set(
      reservedLegendIdsForAbilityCosts(
        ability,
        state,
        current.sourceCardId,
        current.sourcePlayerId,
        current.boundTargets,
      ).map(String),
    );
    if (
      !canSpendSelectedEddies(state.G, current.sourcePlayerId, cost, current.paymentSourceIds) ||
      current.paymentSourceIds.some((id) => reserved.has(String(id)))
    ) {
      emitResolutionFailedLog(
        state,
        current,
        "the selected payment is no longer valid",
        operations,
      );
      state.G.turnMetadata.currentTrigger = undefined;
      continueTriggerResolution(state, operations);
      return;
    }
  }

  if (!abilityHasRequiredEffectTargets(ability, ctx, current.nextEffectIndex)) {
    emitNoValidTargetsLog(current.sourceCardId, current.sourcePlayerId, ability, ctx, operations);
    state.G.turnMetadata.currentTrigger = undefined;
    continueTriggerResolution(state, operations);
    return;
  }

  const pendingBinding = getPendingSelectableBinding(ability, current.boundTargets);
  if (pendingBinding) {
    const selection = getSelection(pendingBinding.target);
    const targets = resolveTarget(pendingBinding.target, ctx);
    const min = selection?.min ?? 1;
    const max = selection?.max ?? 1;
    const chooserId =
      selection?.chooser === "rival"
        ? state.ctx.playerIds.find((id) => id !== current.sourcePlayerId)!
        : current.sourcePlayerId;
    const canDecline =
      selection?.canDecline === true ||
      min === 0 ||
      bindingFeedsPaidPlayCard(ability, pendingBinding.id);
    const lacksRequiredPair =
      selection?.pairConstraint !== undefined &&
      !hasValidGigCopyPair(state, targets, selection.pairConstraint);
    if (targets.length === 0 || targets.length < min || lacksRequiredPair) {
      // A target decision with no legal candidates has no player choice,
      // including an optional "up to" selection. Resolve the binding empty so
      // the remaining effects and queued triggers can continue immediately.
      if (min > 0) {
        const card = state.G.cardIndex[current.sourceCardId as string];
        const insufficient = targets.length > 0 && targets.length < min;
        operations.event.emit({
          type: "actionLog",
          messageKey: insufficient
            ? "trigger.insufficientTargets"
            : "trigger.requiredTargetUnavailable",
          params: {
            cardName: card ? defOf(card).displayName : "Unknown card",
            targetDescription: describeRequiredTarget(pendingBinding.target),
            ...(insufficient ? { requiredCount: min, availableCount: targets.length } : {}),
          },
          playerId: current.sourcePlayerId,
          category: "trigger",
          cardIds: [current.sourceCardId as string],
        });
      }
      current.boundTargets[pendingBinding.id] = [];
      resumeCurrentTrigger(state, operations);
      return;
    }
    // Auto-select a single mandatory target. Program play abilities remain
    // player-selectable unless their card text limits the choice to the
    // multiple-target case.
    if (
      targets.length === 1 &&
      min === 1 &&
      max === 1 &&
      !canDecline &&
      (selection?.autoSelectSingle === true ||
        !isProgramPlayAbility(current.sourceCardId, ability, state)) &&
      !requiresExplicitSelectableBinding(ability, pendingBinding.id)
    ) {
      const targetId = targets[0]!;
      current.boundTargets[pendingBinding.id] = [targetId];
      if (selection?.autoSelectSingle === true) {
        const targetLog = buildEffectTargetActionLogDetails(
          state,
          current.sourceCardId,
          [targetId],
          chooserId,
        );
        operations.event.emit({
          type: "actionLog",
          messageKey: "trigger.targetResolved",
          params: targetLog.params,
          playerId: chooserId,
          category: "trigger",
          cardIds: targetLog.cardIds,
        });
      }
      resumeCurrentTrigger(state, operations);
      return;
    }
    const targetPurpose = bindingTargetPurpose(ability, pendingBinding.id);
    operations.game.setPendingChoice({
      type: "chooseTarget",
      chooserId,
      effectId: current.id,
      payload: {
        type: "effectTarget",
        targetKind: pendingBinding.target.selector === "gig" ? "gig" : "card",
        eligibleIds: targets,
        adjustGig: findFollowingAdjustGig(ability, pendingBinding.id),
        min,
        max,
        pairConstraint: selection?.pairConstraint,
        canDecline,
        sourceCardId: current.sourceCardId,
        sourcePlayerId: current.sourcePlayerId,
        abilityIndex: current.abilityIndex,
        contextTargets: current.contextTargets,
        boundTargets: current.boundTargets,
        selectedBindingId: pendingBinding.id,
        ...(targetPurpose
          ? { targetPurpose }
          : bindingFeedsPaidPlayCard(ability, pendingBinding.id)
            ? {
                targetPurpose: "playCard" as const,
                availableEddiesAfterCosts: availableEddiesAfterAbilityCosts(
                  ability,
                  state,
                  current.sourceCardId,
                  current.sourcePlayerId,
                  current.boundTargets,
                ),
                effectiveCostsByCardId: Object.fromEntries(
                  targets.map((targetId) => [
                    targetId as string,
                    computeEffectiveCost(state, targetId as CardInstanceId, current.sourcePlayerId),
                  ]),
                ),
              }
            : {}),
      },
    });
    return;
  }

  if (!current.costsPaid) {
    if (!canPayAbilityCosts(ability, ctx)) {
      emitResolutionFailedLog(state, current, "its activation costs could not be paid", operations);
      state.G.turnMetadata.currentTrigger = undefined;
      continueTriggerResolution(state, operations);
      return;
    }
    const pendingCost = getPendingSelectableCost(ability, current.boundTargets, ctx);
    if (pendingCost) {
      const selection = getSelection(pendingCost.cost.target);
      const targets = resolveSelectableCostTargets(pendingCost.cost, ctx);
      const min = selection?.min ?? 1;
      const max = selection?.max ?? 1;
      if (targets.length < min) {
        emitNoValidTargetsLog(
          current.sourceCardId,
          current.sourcePlayerId,
          ability,
          ctx,
          operations,
        );
        state.G.turnMetadata.currentTrigger = undefined;
        continueTriggerResolution(state, operations);
        return;
      }
      operations.game.setPendingChoice({
        type: "chooseTarget",
        chooserId: current.sourcePlayerId,
        effectId: current.id,
        payload: {
          type: "effectTarget",
          targetKind: pendingCost.cost.target.selector === "gig" ? "gig" : "card",
          eligibleIds: targets,
          min,
          max,
          canDecline: min === 0,
          sourceCardId: current.sourceCardId,
          sourcePlayerId: current.sourcePlayerId,
          abilityIndex: current.abilityIndex,
          contextTargets: current.contextTargets,
          boundTargets: current.boundTargets,
          selectedBindingId: pendingCost.bindingId,
        },
      });
      return;
    }
    const eventsBeforeCosts = operations.event.getEmittedEvents().length;
    payAbilityCosts(ability, ctx, operations, current.paymentSourceIds);
    enqueueTriggerEventsSince(eventsBeforeCosts, state, operations);
    current.costsPaid = true;
  }

  // Nested bodies (chooseEffect options, partial expansions, if/else follow-ups)
  // keep their own resume index so they cannot clobber the outer ability index.
  if (current.continuation) {
    const cont = current.continuation;
    const contStatus = executeAbilityEffects(cont.effects, ctx, operations, cont.nextIndex, {
      nested: true,
    });
    if (contStatus === "suspended") return;
    current.continuation = undefined;
  }

  const status = executeAbilityEffects(ability.effects, ctx, operations, current.nextEffectIndex);
  if (status === "suspended") return;

  state.G.turnMetadata.currentTrigger = undefined;
  continueTriggerResolution(state, operations);
}

function passesEventFilter(
  event: GameEvent,
  ability: Ability,
  state: MatchState,
  sourcePlayerId: PlayerId,
  abilityCardId?: CardInstanceId,
  powerAtSteal?: number,
): boolean {
  if (!ability.trigger) return false;

  // Non-event triggers (play, attack, call, flip, defeated, etc.) are already
  // matched to the correct event by matchTriggers' targeted pass — let them through.
  if (ability.trigger.trigger !== "event") return true;

  // Event-typed triggers: matchTriggers' broadcast pass already pre-filters by DSL
  // event name, so the only remaining work is applying per-event property filters.
  if (ability.trigger.event.event === "cardPlayed" && event.type === "cardPlayed") {
    const filter = ability.trigger.event;
    const card = state.G.cardIndex[event.cardId as string];
    if (!card) return false;
    if (filter.player) {
      const playedController = card.controllerId as string;
      if (filter.player === "friendly" && playedController !== (sourcePlayerId as string)) {
        return false;
      }
      if (filter.player === "rival" && playedController === (sourcePlayerId as string)) {
        return false;
      }
    }
    if (!cardMatchesEventFilter(filter.target, card, abilityCardId, state, sourcePlayerId))
      return false;
  }

  if (ability.trigger.event.event === "cardAttacks" && event.type === "attackDeclared") {
    const filter = ability.trigger.event;
    const attacker = state.G.cardIndex[event.attackerId as string];
    if (!attacker) return false;
    if (filter.player) {
      const attackerController = attacker.controllerId as string;
      if (filter.player === "friendly" && attackerController !== (sourcePlayerId as string)) {
        return false;
      }
      if (filter.player === "rival" && attackerController === (sourcePlayerId as string)) {
        return false;
      }
    }
    if (!cardMatchesEventFilter(filter.target, attacker, abilityCardId, state, sourcePlayerId))
      return false;
  }

  if (ability.trigger.event.event === "cardSpent" && event.type === "cardSpent") {
    const filter = ability.trigger.event;
    const spentCard = state.G.cardIndex[event.cardId as string];
    if (!spentCard) return false;
    if (filter.player && filter.player !== "any") {
      const spentController = spentCard.controllerId as string;
      if (filter.player === "friendly" && spentController !== (sourcePlayerId as string)) {
        return false;
      }
      if (filter.player === "rival" && spentController === (sourcePlayerId as string)) {
        return false;
      }
    }
    if (!cardMatchesEventFilter(filter.target, spentCard, abilityCardId, state, sourcePlayerId)) {
      return false;
    }
  }

  if (ability.trigger.event.event === "cardDefeated" && event.type === "cardDefeated") {
    const filter = ability.trigger.event;
    if (filter.player && filter.player !== "any") {
      const defeatedController = event.snapshot.controllerId as string;
      if (filter.player === "friendly" && defeatedController !== (sourcePlayerId as string)) {
        return false;
      }
      if (filter.player === "rival" && defeatedController === (sourcePlayerId as string)) {
        return false;
      }
    }
    if (
      !defeatedCardMatchesEventFilter(filter.target, event, abilityCardId, state, sourcePlayerId)
    ) {
      return false;
    }
  }

  if (ability.trigger.event.event === "blockerActivated" && event.type === "blockerActivated") {
    const filter = ability.trigger.event;
    const blocker = state.G.cardIndex[event.blockerId as string];
    if (!blocker) return false;
    if (filter.player && filter.player !== "any") {
      const blockerController = blocker.controllerId as string;
      if (filter.player === "friendly" && blockerController !== (sourcePlayerId as string)) {
        return false;
      }
      if (filter.player === "rival" && blockerController === (sourcePlayerId as string)) {
        return false;
      }
    }
    if (!cardMatchesEventFilter(filter.target, blocker, abilityCardId, state, sourcePlayerId)) {
      return false;
    }
  }

  if (ability.trigger.event.event === "gigValueChanged" && event.type === "gigValueChanged") {
    const filter = ability.trigger.event;
    if (filter.direction) {
      const decreased = event.newValue < event.previousValue;
      const increased = event.newValue > event.previousValue;
      if (filter.direction === "decrease" && !decreased) return false;
      if (filter.direction === "increase" && !increased) return false;
    }
    // The effect's controller and the affected Gig's controller are independent.
    if (filter.player) {
      // A Gig's controller and the player whose effect adjusted it can differ.
      // A value change without an adjustment actor (for example, a reroll) cannot
      // satisfy a trigger that explicitly names the adjusting player.
      if (!event.adjustedByPlayerId) return false;
      if (
        filter.player === "rival" &&
        (event.adjustedByPlayerId as string) === (sourcePlayerId as string)
      ) {
        return false;
      }
      if (
        filter.player === "friendly" &&
        (event.adjustedByPlayerId as string) !== (sourcePlayerId as string)
      ) {
        return false;
      }
    }
    if (filter.target.controller === "friendly" && event.playerId !== sourcePlayerId) return false;
    if (filter.target.controller === "rival" && event.playerId === sourcePlayerId) return false;
  }

  if (ability.trigger.event.event === "gigsSwapped" && event.type === "gigsSwapped") {
    const filter = ability.trigger.event;
    if (filter.player === "friendly" && event.playerId !== sourcePlayerId) return false;
    if (filter.player === "rival" && event.playerId === sourcePlayerId) return false;
    if (filter.target.controller === "friendly" && !event.fromPlayerIds.includes(sourcePlayerId)) {
      return false;
    }
    if (
      filter.target.controller === "rival" &&
      !event.fromPlayerIds.some((playerId) => playerId !== sourcePlayerId)
    ) {
      return false;
    }
  }

  if (ability.trigger.event.event === "gigRolled" && event.type === "gigDieRolled") {
    const filter = ability.trigger.event;
    if (filter.origin !== undefined && event.origin !== filter.origin) {
      return false;
    }
    if (filter.player) {
      if (
        filter.player === "friendly" &&
        (event.playerId as string) !== (sourcePlayerId as string)
      ) {
        return false;
      }
      if (filter.player === "rival" && (event.playerId as string) === (sourcePlayerId as string)) {
        return false;
      }
    }
    const die = state.G.gigDice[event.dieId as string];
    if (!die) return false;
    if (filter.target.sides !== undefined) {
      const wanted = Array.isArray(filter.target.sides)
        ? filter.target.sides
        : [filter.target.sides];
      if (!wanted.includes(die.dieType)) return false;
    }
    if (filter.target.minValue !== undefined && die.faceValue < filter.target.minValue) {
      return false;
    }
    if (filter.target.maxValue !== undefined && die.faceValue > filter.target.maxValue) {
      return false;
    }
    if (filter.target.valueParity !== undefined) {
      const wantEven = filter.target.valueParity === "even";
      if ((die.faceValue % 2 === 0) !== wantEven) return false;
    }
  }

  if (ability.trigger.event.event === "turnEnded" && event.type === "turnEnded") {
    const filter = ability.trigger.event;
    if (filter.player && filter.player !== "any") {
      if (
        filter.player === "friendly" &&
        (event.playerId as string) !== (sourcePlayerId as string)
      ) {
        return false;
      }
      if (filter.player === "rival" && (event.playerId as string) === (sourcePlayerId as string)) {
        return false;
      }
    }
  }

  if (ability.trigger.event.event === "turnStarted" && event.type === "turnStarted") {
    const filter = ability.trigger.event;
    if (filter.player && filter.player !== "any") {
      if (
        filter.player === "friendly" &&
        (event.playerId as string) !== (sourcePlayerId as string)
      ) {
        return false;
      }
      if (filter.player === "rival" && (event.playerId as string) === (sourcePlayerId as string)) {
        return false;
      }
    }
  }

  if (ability.trigger.event.event === "fightResolved" && event.type === "attackResolved") {
    // Only fight outcomes; direct attacks (gigsStolen / blocked) don't fire fightResolved.
    if (event.attackKind !== "fight") return false;
    if (
      event.result !== "attackerWins" &&
      event.result !== "defenderWins" &&
      event.result !== "mutual"
    ) {
      return false;
    }
    const filter = ability.trigger.event;
    if (filter.result !== undefined && filter.result !== event.result) return false;
    const attacker = state.G.cardIndex[event.attackerId as string];
    const defender = event.defenderId ? state.G.cardIndex[event.defenderId as string] : undefined;
    if (!attacker) return false;
    if (filter.player && filter.player !== "any") {
      const attackerController = attacker.controllerId as string;
      if (filter.player === "friendly" && attackerController !== (sourcePlayerId as string)) {
        return false;
      }
      if (filter.player === "rival" && attackerController === (sourcePlayerId as string)) {
        return false;
      }
    }
    if (
      filter.attacker &&
      !cardMatchesEventFilter(filter.attacker, attacker, abilityCardId, state, sourcePlayerId)
    ) {
      return false;
    }
    if (filter.defender) {
      if (!defender) return false;
      if (
        !cardMatchesEventFilter(filter.defender, defender, abilityCardId, state, sourcePlayerId)
      ) {
        return false;
      }
    }
    if (filter.winner) {
      const winner =
        event.result === "attackerWins"
          ? attacker
          : event.result === "defenderWins"
            ? defender
            : undefined;
      if (
        !winner ||
        !cardMatchesEventFilter(filter.winner, winner, abilityCardId, state, sourcePlayerId)
      ) {
        return false;
      }
    }
  }

  if (ability.trigger.event.event === "gigStolen" && event.type === "gigStolen") {
    const filter = ability.trigger.event;
    const stolenDieIds = event.dieIds?.length ? event.dieIds : [event.dieId];
    if (filter.minAmount !== undefined && stolenDieIds.length < filter.minAmount) {
      return false;
    }
    if (filter.player) {
      if (
        filter.player === "friendly" &&
        (event.toPlayerId as string) !== (sourcePlayerId as string)
      ) {
        return false;
      }
      if (
        filter.player === "rival" &&
        (event.toPlayerId as string) === (sourcePlayerId as string)
      ) {
        return false;
      }
    }
    if (filter.source?.selector === "self") {
      if (!event.sourceCardId || !abilityCardId) return false;
      if ((event.sourceCardId as string) !== (abilityCardId as string)) {
        return false;
      }
    }
    if (filter.source?.selector === "host") {
      // The source must be the host of the ability card (e.g. gorilla-arms
      // attached to huscle — only when huscle steals does the filter pass).
      if (!event.sourceCardId || !abilityCardId) return false;
      const abilityCard = state.G.cardIndex[abilityCardId as string];
      const hostId = abilityCard?.meta.attachedToId;
      if (!hostId || (event.sourceCardId as string) !== (hostId as string)) {
        return false;
      }
    }
    if (filter.source?.selector === "card") {
      // Filter the thief (event source) by static card data: cardTypes,
      // classifications, controller, etc. (e.g. evelyn-parker requires a
      // friendly Corpo/Ganger Unit; take-control requires a rival Unit).
      if (!event.sourceCardId) return false;
      const sourceCard = state.G.cardIndex[event.sourceCardId as string];
      if (!sourceCard) return false;
      if (
        !cardMatchesEventFilter(filter.source, sourceCard, abilityCardId, state, sourcePlayerId)
      ) {
        return false;
      }
    }
    if (filter.target) {
      if (
        filter.target.controller === "friendly" &&
        (event.fromPlayerId as string) !== (sourcePlayerId as string)
      ) {
        return false;
      }
      if (
        filter.target.controller === "rival" &&
        (event.fromPlayerId as string) === (sourcePlayerId as string)
      ) {
        return false;
      }
      // Filter the stolen die (event.dieId) by the Gig target's die-level
      // filters: sides, minValue, maxValue, valueParity. Used by cards that
      // trigger only when a specific kind of Gig is stolen (e.g. 6th-street-
      // recruits only cares about a stolen d6).
      const matchesTarget = stolenDieIds.some((dieId) => {
        const die = state.G.gigDice[dieId as string];
        if (!die) return false;
        if (filter.target.sides !== undefined) {
          const wanted = Array.isArray(filter.target.sides)
            ? filter.target.sides
            : [filter.target.sides];
          if (!wanted.includes(die.dieType)) return false;
        }
        if (filter.target.minValue !== undefined && die.faceValue < filter.target.minValue) {
          return false;
        }
        if (filter.target.maxValue !== undefined && die.faceValue > filter.target.maxValue) {
          return false;
        }
        if (filter.target.valueParity !== undefined) {
          const wantEven = filter.target.valueParity === "even";
          if ((die.faceValue % 2 === 0) !== wantEven) return false;
        }
        return true;
      });
      if (!matchesTarget) return false;
    }
    if (filter.valueLessThanSourcePower) {
      if (!event.sourceCardId) return false;
      const thiefPower = powerAtSteal ?? getEffectivePower(state, event.sourceCardId as string);
      if (
        !stolenDieIds.some((dieId) => {
          const stolen = state.G.gigDice[dieId as string];
          return stolen !== undefined && stolen.faceValue < thiefPower;
        })
      ) {
        return false;
      }
    }
  }

  return true;
}

function defeatedCardMatchesEventFilter(
  filter: import("@tcg/cyberpunk-types").TargetDSL,
  event: Extract<GameEvent, { type: "cardDefeated" }>,
  abilityCardId: CardInstanceId | undefined,
  state: MatchState,
  sourcePlayerId: PlayerId,
): boolean {
  if (filter.selector === "self") return abilityCardId === event.cardId;
  if (filter.selector === "host") {
    const abilityCard = abilityCardId && state.G.cardIndex[abilityCardId as string];
    return (
      abilityCard?.meta.attachedToId === event.cardId ||
      (abilityCardId !== undefined && event.snapshot.attachedGearIds.includes(abilityCardId))
    );
  }
  if (filter.selector !== "card") return false;
  return defeatedCardMatchesFilter(
    event.snapshot,
    filter,
    abilityCardId,
    sourcePlayerId,
    event.cardId,
  );
}

/** Match the event card without searching for a possibly different card. */
function cardMatchesEventFilter(
  filter: import("@tcg/cyberpunk-types").TargetDSL,
  card: import("./types/card-instance.ts").CardInstance,
  abilityCardId: CardInstanceId | undefined,
  state: MatchState,
  sourcePlayerId: PlayerId,
): boolean {
  if (filter.selector === "self") {
    return abilityCardId !== undefined && (card.instanceId as string) === (abilityCardId as string);
  }
  if (filter.selector === "host") {
    if (!abilityCardId) return false;
    const abilityCard = state.G.cardIndex[abilityCardId as string];
    if (!abilityCard?.meta.attachedToId) return false;
    return (card.instanceId as string) === (abilityCard.meta.attachedToId as string);
  }
  if (filter.selector === "card") {
    if (
      !cardMatchesPerCardPredicates(card, filter, { sourceCardId: abilityCardId, sourcePlayerId })
    )
      return false;
    const hasSelectionPredicate = cardTargetNeedsSelection(filter);
    if (!hasSelectionPredicate) return true;
    if (!abilityCardId) return false;
    return resolveTarget(filter, {
      state,
      sourceCardId: abilityCardId,
      sourcePlayerId,
      abilityIndex: 0,
      contextTargets: {},
      boundTargets: {},
    }).includes(card.instanceId as string);
  }
  return false;
}

/**
 * Builds contextTargets from an event, injecting event data like the attacking card.
 * These are available via `selector: "context", key: "triggerCard"` in ability DSL.
 */
function buildContextTargets(event: GameEvent): Record<string, string[]> {
  const ctx: Record<string, string[]> = {};
  if (event.type === "attackDeclared" && event.attackerId) {
    ctx["triggerCard"] = [event.attackerId as string];
  }
  if (event.type === "cardPlayed" && event.cardId) {
    ctx["triggerCard"] = [event.cardId as string];
  }
  if (event.type === "cardSpent" && event.cardId) {
    ctx["triggerCard"] = [event.cardId as string];
  }
  if (event.type === "cardDefeated" && event.cardId) {
    ctx["triggerCard"] = [event.cardId as string];
    if (event.hostId) {
      ctx["host"] = [event.hostId as string];
    }
  }
  if (event.type === "blockerActivated" && event.blockerId) {
    ctx["triggerCard"] = [event.blockerId as string];
  }
  if (event.type === "gigStolen" && event.dieId) {
    ctx["triggeredGigs"] = (event.dieIds?.length ? event.dieIds : [event.dieId]).map(String);
    if (event.sourceCardId) {
      ctx["triggerCard"] = [event.sourceCardId as string];
    }
  }
  if (event.type === "gigDieRolled" && event.dieId) {
    ctx["triggeredGigs"] = [event.dieId as string];
  }
  if (event.type === "attackResolved" && event.attackKind === "fight") {
    ctx["fightAttacker"] = [event.attackerId as string];
    if (event.defenderId) ctx["fightDefender"] = [event.defenderId as string];
  }
  return ctx;
}

function resolveBindings(
  ability: Ability,
  state: MatchState,
  sourceCardId: CardInstanceId,
  sourcePlayerId: PlayerId,
  contextTargets: Record<string, string[]> = {},
): Record<string, string[]> {
  const bound: Record<string, string[]> = {};
  if (!ability.bindings) return bound;

  const ctx: ResolutionContext = {
    state,
    sourceCardId,
    sourcePlayerId,
    abilityIndex: -1,
    contextTargets,
    boundTargets: {},
  };

  for (const binding of ability.bindings) {
    if (isSelectableBinding(binding)) continue;
    const targets = resolveTarget(binding.target, ctx);
    if (targets.length > 0) {
      bound[binding.id] = [targets[0]!];
    }
  }

  return bound;
}

export function executeAbilityEffects(
  effects: Effect[],
  ctx: ResolutionContext,
  operations: Operations,
  startIndex = 0,
  opts: { nested?: boolean } = {},
): AbilityExecutionStatus {
  if (!effects || effects.length === 0) return "resolved";
  for (let i = startIndex; i < effects.length; i++) {
    const effect = effects[i]!;
    if (effect.conditions && effect.conditions.length > 0) {
      const failedConditions = effect.conditions.filter((c) => !evaluateCondition(c, ctx));
      if (failedConditions.length > 0) {
        emitSkippedEffectLog(effect, failedConditions, ctx, operations);
        continue;
      }
    }

    // A condition that already passed does not make a missing target legal.
    // Log the invalid choice and keep going (CR 10.6.2, 10.7), including when
    // the instruction is optional.
    if ("target" in effect && effect.target && !effectHasTarget(effect, ctx)) {
      emitEffectNoValidTargetsLog(effect, ctx, operations);
      continue;
    }

    const eventsBefore = operations.event.getEmittedEvents().length;
    const result = resolveEffect(effect, ctx, operations);
    if (result.status === "suspended") {
      const current = ctx.state.G.turnMetadata.currentTrigger;
      if (current) {
        if (opts.nested) {
          // Preserve outer ability nextEffectIndex; only advance the nested frame.
          current.continuation = { effects, nextIndex: i + 1 };
        } else {
          current.nextEffectIndex = i + 1;
          current.continuation = undefined;
        }
      }
      return "suspended";
    }

    // Process triggers for events emitted during effect resolution when the effect itself
    // performs a game action that normally has a dedicated move.
    const eventsAfter = operations.event.getEmittedEvents();
    const effectEvents = eventsAfter.slice(eventsBefore);
    emitResolvedEffectLog(effect, effectEvents, ctx, operations);
    if (result.status === "noAction" && !effectEvents.some((event) => event.type === "actionLog")) {
      emitEffectNoActionLog(effect, ctx, operations);
    }
    enqueueTriggerEventsSince(eventsBefore, ctx.state, operations);

    if (result.status === "partial" && result.remaining.length > 0) {
      const status = executeAbilityEffects(result.remaining, ctx, operations, 0, { nested: true });
      if (status === "suspended") {
        // Partial expansion replaces this effect slot; advance the outer list past it
        // so resume does not re-enter chooseEffect after the nested body finishes.
        const current = ctx.state.G.turnMetadata.currentTrigger;
        if (current && !opts.nested) {
          current.nextEffectIndex = i + 1;
        }
        return "suspended";
      }
      return "resolved";
    }
  }
  return "resolved";
}

function emitResolvedEffectLog(
  effect: Effect,
  effectEvents: readonly GameEvent[],
  ctx: ResolutionContext,
  operations: Operations,
): void {
  if (effect.effect !== "draw") return;

  const drawEvents = effectEvents.filter(
    (event): event is Extract<GameEvent, { type: "cardsDrawn" }> =>
      event.type === "cardsDrawn" && event.count > 0,
  );
  if (drawEvents.length === 0) return;

  const drawnCount = drawEvents.reduce((sum, event) => sum + event.count, 0);
  const drawnCardIds = drawEvents.flatMap((event) => event.cardIds as unknown as string[]);
  const drawnCardNames = drawnCardIds
    .map((cardId) => ctx.state.G.cardIndex[cardId])
    .filter((card): card is NonNullable<typeof card> => card !== undefined)
    .map((card) => {
      const definition = defOf(card);
      return definition.displayName ?? definition.name;
    });
  const card = ctx.state.G.cardIndex[ctx.sourceCardId as string];
  const sourceCardName = card ? defOf(card).displayName : "Unknown card";
  const drawPlayerId = drawEvents[0]?.playerId ?? ctx.sourcePlayerId;

  operations.event.emit({
    type: "actionLog",
    messageKey: "effect.draw.resolved",
    params: {
      sourceCardName,
      drawnCount,
      drawnCardIds: privateField(drawnCardIds as readonly string[], [drawPlayerId]),
      drawnCardNames: privateField(drawnCardNames.join(", "), [drawPlayerId]),
    },
    playerId: ctx.sourcePlayerId,
    category: "effect",
    cardIds: [ctx.sourceCardId as string],
  });
}

function emitSkippedEffectLog(
  effect: Effect,
  failedConditions: readonly Condition[],
  ctx: ResolutionContext,
  operations: Operations,
): void {
  const card = ctx.state.G.cardIndex[ctx.sourceCardId as string];
  const sourceCardName = card ? defOf(card).displayName : "Unknown card";
  operations.event.emit({
    type: "actionLog",
    messageKey: effect.effect === "draw" ? "effect.draw.skipped" : "effect.skipped",
    params: {
      sourceCardName,
      ...(effect.effect === "draw" ? {} : { effectName: effectLogName(effect) }),
      reason: describeFailedConditions(failedConditions),
    },
    playerId: ctx.sourcePlayerId,
    category: "effect",
    cardIds: [ctx.sourceCardId as string],
  });
}

export function emitEffectNoActionLog(
  effect: Effect,
  ctx: ResolutionContext,
  operations: Operations,
): void {
  const card = ctx.state.G.cardIndex[ctx.sourceCardId as string];
  operations.event.emit({
    type: "actionLog",
    messageKey: "effect.noAction",
    params: {
      sourceCardName: card ? defOf(card).displayName : "Unknown card",
      effectName: effectLogName(effect),
    },
    playerId: ctx.sourcePlayerId,
    category: "effect",
    cardIds: [ctx.sourceCardId as string],
  });
}

function emitEffectNoValidTargetsLog(
  effect: Effect,
  ctx: ResolutionContext,
  operations: Operations,
): void {
  const card = ctx.state.G.cardIndex[ctx.sourceCardId as string];
  operations.event.emit({
    type: "actionLog",
    messageKey: "effect.noValidTargets",
    params: {
      sourceCardName: card ? defOf(card).displayName : "Unknown card",
      effectName: effectLogName(effect),
    },
    playerId: ctx.sourcePlayerId,
    category: "effect",
    cardIds: [ctx.sourceCardId as string],
  });
}

function describeFailedConditions(conditions: readonly Condition[]): string {
  if (conditions.length === 1) {
    return describeConditionFailure(conditions[0]!);
  }
  return "conditions were not met";
}

function describeConditionFailure(condition: Condition): string {
  switch (condition.condition) {
    case "hasGigAtMaxValue":
      return `no ${relativePlayerText(condition.controller)} Gig is at max value`;
    case "hasGigPair":
      return `${relativePlayerText(condition.controller)} does not control a value-pair`;
    case "hasDistinctGigValues":
      return `${relativePlayerText(condition.controller)} does not control ${condition.minCount} different Gig values`;
    case "hasMinGig":
      return `${relativePlayerText(condition.controller)} does not control a min Gig`;
    case "hasEvenAndOddGigValues":
      return `${relativePlayerText(condition.controller)} does not control both even and odd Gig values`;
    case "hasGigCount": {
      const gigDescription =
        condition.maxValue === 1
          ? "min Gigs"
          : condition.minValue === undefined
            ? "matching Gigs"
            : `Gigs with value ${condition.minValue} or higher`;
      return `${relativePlayerText(condition.controller)} does not control ${comparisonText(
        condition.comparison,
      )} ${condition.value} ${gigDescription}`;
    }
    case "hasEquippedUnitsOrLegends":
      return `${relativePlayerText(condition.controller)} does not control ${condition.minCount} equipped Units and/or Legends`;
    case "matchingGig":
      return `no ${relativePlayerText(condition.controller)} Gig matches the target`;
    case "streetCred":
      return `${relativePlayerText(condition.controller)} Street Cred is not ${comparisonText(
        condition.comparison,
      )} ${condition.value}`;
    case "streetCredComparison":
      return `${relativePlayerText(condition.controller)} Street Cred is not ${comparisonText(
        condition.comparison,
      )} ${relativePlayerText(condition.other)} Street Cred`;
    case "gigCountComparison":
      return `${relativePlayerText(condition.controller)} Gig count is not ${comparisonText(
        condition.comparison,
      )} ${relativePlayerText(condition.other)} Gig count`;
    case "streetCredDifference":
      return `${relativePlayerText(condition.controller)} Street Cred does not differ from ${relativePlayerText(
        condition.other,
      )} Street Cred by ${comparisonText(condition.comparison)} ${condition.value}`;
    case "gigCountDifference":
      return `${relativePlayerText(condition.controller)} Gig count is not ${comparisonText(
        condition.comparison,
      )} ${relativePlayerText(condition.other)} Gig count plus ${condition.value}`;
    case "streetCredParity":
      return `${relativePlayerText(condition.controller)} Street Cred is not ${condition.parity}`;
    case "allFriendlyLegendsFaceUp":
      return "not all friendly Legends are face-up";
    case "cardState":
      return "the required card state is not true";
    case "turn":
      return `it is not the ${relativePlayerText(condition.player)} turn`;
    case "overtime":
      return condition.active === false ? "overtime is active" : "overtime is not active";
    case "targetValue":
      return "the target value condition is not true";
    case "targetBecameValue":
      return "the target did not change to the required value";
    case "attacking":
      return "the required card is not attacking";
    case "hasLag":
      return "the required card does not have Lag";
    case "hasStolenGigThisTurn":
      return "the required card did not steal a Gig this turn";
    case "fightKind":
      return "the attack type condition is not true";
    case "costMatchesGig":
      return `no ${relativePlayerText(condition.controller)} Gig matches the card cost`;
    case "cardStat":
      return `${relativePlayerText(undefined)} card ${condition.property} is not ${comparisonText(
        condition.comparison,
      )} ${condition.value}`;
    case "cardName":
      return `target card is not named "${condition.name}"`;
    case "targetExists":
      return "the required target does not exist";
    case "gigSides":
      return "the required gig die sides are not present";
    case "any":
      return "none of the alternative conditions are true";
    case "not":
      return "negated condition is true";
    case "targetParity":
      return `the target gig value is not ${condition.parity}`;
    case "discardedCountMatchesGig":
      return `discarded card count does not match a ${relativePlayerText(condition.controller)} Gig value`;
    case "fixerAreaCount":
      return `${relativePlayerText(condition.controller)} fixer area count is not ${comparisonText(
        condition.comparison,
      )} ${condition.value}`;
    default:
      return assertNever(condition);
  }
}

function relativePlayerText(player: string | undefined): string {
  if (player === "rival") return "rival";
  return "friendly";
}

function comparisonText(comparison: string): string {
  switch (comparison) {
    case "eq":
      return "equal to";
    case "lt":
      return "less than";
    case "lte":
      return "less than or equal to";
    case "gt":
      return "greater than";
    case "gte":
      return "greater than or equal to";
    default:
      return comparison;
  }
}

function canPayAbilityCosts(ability: Ability, ctx: ResolutionContext): boolean {
  if (!ability.costs) return true;
  for (let i = 0; i < (ability.costs as AbilityCost[]).length; i++) {
    const cost = (ability.costs as AbilityCost[])[i]!;
    switch (cost.cost) {
      case "spend": {
        const selection = getSelection(cost.target);
        if (selection && !ctx.boundTargets[abilityCostBindingId(i)]) break;
        const targets = resolveCostTargets(cost, i, ctx);
        if (targets.length < (selection?.min ?? 0)) return false;
        for (const id of targets) {
          const card = ctx.state.G.cardIndex[id as string];
          if (card?.meta.spent) return false;
        }
        break;
      }
      case "payCardCost":
      case "payEddies": {
        break;
      }
      default:
        return assertNever(cost);
    }
  }
  return canPayAbilityEddieCosts(
    ability,
    ctx.state,
    ctx.sourceCardId,
    ctx.sourcePlayerId,
    ctx.boundTargets,
  );
}

function computePayEddiesAmount(
  cost: Extract<AbilityCost, { cost: "payEddies" }>,
  ctx: ResolutionContext,
): number {
  let amount = cost.amount;
  if (cost.reduction) {
    const count = resolveTarget(cost.reduction.target, ctx).length;
    amount -= count * cost.reduction.reductionPerCount;
    const min = cost.reduction.min ?? 0;
    amount = Math.max(amount, min);
  }
  return amount;
}

function payAbilityCosts(
  ability: Ability,
  ctx: ResolutionContext,
  operations: Operations,
  paymentSourceIds?: readonly CardInstanceId[],
): void {
  if (!ability.costs) return;
  const excludedLegendIds = reservedLegendIdsForAbilityCosts(
    ability,
    ctx.state,
    ctx.sourceCardId,
    ctx.sourcePlayerId,
    ctx.boundTargets,
  );
  let paymentOffset = 0;
  const spend = (amount: number) => {
    const sourceIds = paymentSourceIds?.slice(paymentOffset, paymentOffset + amount);
    paymentOffset += amount;
    operations.game.spendEddies(ctx.sourcePlayerId, amount, "abilityCost", {
      excludedLegendIds,
      ...(sourceIds === undefined ? {} : { sourceIds: [...sourceIds] }),
    });
  };
  for (let i = 0; i < (ability.costs as AbilityCost[]).length; i++) {
    const cost = (ability.costs as AbilityCost[])[i]!;
    switch (cost.cost) {
      case "spend": {
        const targets = resolveCostTargets(cost, i, ctx);
        for (const id of targets) {
          operations.card.spend(id as CardInstanceId);
        }
        break;
      }
      case "payCardCost": {
        const card = ctx.state.G.cardIndex[ctx.sourceCardId as string];
        if (card) {
          spend(defOf(card).cost ?? 0);
          if (card.zone === "hand" && defOf(card).type === "program") {
            operations.zone.moveCard(ctx.sourceCardId, "trash", ctx.sourcePlayerId);
          }
        }
        break;
      }
      case "payEddies": {
        spend(computePayEddiesAmount(cost, ctx));
        break;
      }
      default:
        assertNever(cost);
    }
  }
}

function effectHasTarget(effect: Effect, ctx: ResolutionContext): boolean {
  if ("target" in effect && effect.target) {
    const targets = resolveTarget(effect.target as any, ctx);
    return targets.length > 0;
  }
  return true;
}

export function abilityHasRequiredEffectTargets(
  ability: Ability,
  ctx: ResolutionContext,
  startIndex = 0,
): boolean {
  // Skip ability if any non-optional effect requires a target but none exist.
  // Also skip if an ifYouDo's optional-with-player-choice doEffect has no valid targets
  // (e.g. Panam: no gear attached → no choice to make → don't spend Panam).
  //
  // Exception: a required targeted effect with zero candidates no-ops at
  // execution (resolveEffect returns { status: "noAction" }). It should only
  // gate the ability when there is no other effect that would still resolve —
  // i.e. the empty-target effect is the sole meaningful outcome. If an
  // independent effect follows (e.g. Floor It's "Draw 1" after a debuff that
  // has no target), the trigger still enqueues so the independent effect runs.
  const effects = ability.effects.slice(startIndex);
  let hasIndependentResolvable = false;
  for (const effect of effects) {
    const conditionsPass =
      !effect.conditions?.length ||
      effect.conditions.every((condition) => evaluateCondition(condition, ctx));
    if (
      conditionsPass &&
      (effectResolvesWithoutCardTarget(effect, ability, ctx) || effectHasTarget(effect, ctx))
    ) {
      hasIndependentResolvable = true;
      break;
    }
  }
  return effects.every((effect) => {
    // An effect whose conditions fail is inert, so it neither needs a target
    // nor counts as an independent resolvable outcome.
    if (effect.conditions?.length && !effect.conditions.every((c) => evaluateCondition(c, ctx))) {
      return true;
    }
    // Effects that resolve without any card target never gate the ability.
    if (effectResolvesWithoutCardTarget(effect, ability, ctx)) return true;
    const target = (effect as any).target;
    if (target.selector === "bound") {
      // Declared ability bindings can be evaluated now (selectable ones
      // always pass; others need ≥1 resolved target). Bindings that are NOT
      // declared — produced mid-ability by an effect like trashFromDeck's
      // `outputBinding` — can't be evaluated until the producing effect
      // runs, so defer (the effect itself returns noAction if empty).
      const declared = ability.bindings?.find((binding) => binding.id === target.id);
      if (!declared) return true;
      if (isSelectableBinding(declared)) return true;
      return resolveTarget(target, ctx).length > 0;
    }
    const hasCandidates = resolveTarget(target, ctx).length > 0;
    // An empty targeted effect doesn't gate the ability when another effect
    // would still resolve independently; it no-ops per-effect instead.
    if (!hasCandidates && hasIndependentResolvable) return true;
    return hasCandidates;
  });
}

/**
 * Whether an effect still resolves when its (possibly empty) card target is
 * absent — i.e. it has no target, an optional/scry target, a selectable bound
 * target, or an ifYouDo whose doEffect doesn't require a missing target.
 *
 * This is the SINGLE source of truth for "does this effect need a card target?",
 * shared by the independence pre-scan and the per-effect gate above so the two
 * never disagree (Floor It: the debuff has no target, but "Draw 1" still fires).
 */
function effectResolvesWithoutCardTarget(
  effect: Effect,
  ability: Ability,
  ctx: ResolutionContext,
): boolean {
  // An effect whose conditions fail is inert — it neither needs a target nor
  // counts as an independent resolvable outcome. This must mirror the gate's
  // conditions branch above so the pre-scan and the gate agree on this axis
  // (e.g. a draw gated on `targetExists(attacker)` is not independent when the
  // attacker is absent).
  if (effect.conditions?.length && !effect.conditions.every((c) => evaluateCondition(c, ctx))) {
    return false;
  }
  if (effect.optional) return true;
  if (effect.effect === "scry") return true;
  if (effect.effect === "ifYouDo") {
    // An ifYouDo only needs a target when its optional doEffect attaches to
    // an explicit target; otherwise it resolves regardless of any card target.
    const doEffect = (effect as import("@tcg/cyberpunk-types").IfYouDoEffect).doEffect;
    if (doEffect.optional && "attachTo" in doEffect && (doEffect as any).attachTo) {
      if (!("target" in doEffect) || !(doEffect as any).target) return true;
      return resolveTarget((doEffect as any).target, ctx).length > 0;
    }
    return true;
  }
  if (!("target" in effect) || !effect.target) return true;
  const target = effect.target as any;
  if (target.selector === "bound") {
    const declared = ability.bindings?.find((binding) => binding.id === target.id);
    if (!declared) return true;
    if (isSelectableBinding(declared)) return true;
  }
  return false;
}

function optionalEffectWaitsOnSelectableBinding(
  effect: Effect,
  ability: Ability,
  ctx: ResolutionContext,
): boolean {
  const refs = [getEffectTarget(effect), getEffectSource(effect)];
  for (const ref of refs) {
    if (!ref || ref.selector !== "bound") continue;
    const binding = ability.bindings?.find((candidate) => candidate.id === ref.id);
    if (binding && isSelectableBinding(binding) && ctx.boundTargets[binding.id] === undefined) {
      return true;
    }
  }
  return false;
}

function getEffectTarget(effect: Effect): { selector?: string; id?: string } | undefined {
  return "target" in effect
    ? (effect.target as { selector?: string; id?: string } | undefined)
    : undefined;
}

function getEffectSource(effect: Effect): { selector?: string; id?: string } | undefined {
  return "source" in effect
    ? (effect.source as { selector?: string; id?: string } | undefined)
    : undefined;
}

function abilityHasApplicableEffects(
  ability: Ability,
  ctx: ResolutionContext,
  deferEffectConditions: boolean,
): boolean {
  return ability.effects.some((effect) => {
    // Effects from one attack declaration can change this condition before
    // the player chooses this pending effect (CR 10.15.1, 11.21.2.1).
    if (effect.conditions?.length) {
      if (deferEffectConditions) return true;
      if (!effect.conditions.every((condition) => evaluateCondition(condition, ctx))) return false;
    }
    if (effect.optional) {
      return (
        effectHasTarget(effect, ctx) || optionalEffectWaitsOnSelectableBinding(effect, ability, ctx)
      );
    }
    return true;
  });
}

function emitNoValidTargetsLog(
  sourceCardId: CardInstanceId,
  sourcePlayerId: PlayerId,
  ability: Ability,
  ctx: ResolutionContext,
  operations: Operations,
): void {
  const card = ctx.state.G.cardIndex[sourceCardId as string];
  const cardName = card ? defOf(card).displayName : "Unknown card";
  operations.event.emit({
    type: "actionLog",
    messageKey: "trigger.noValidTargets",
    params: { cardName, reason: describeUnavailableTargets(ability, ctx) },
    playerId: sourcePlayerId,
    category: "trigger",
    cardIds: [sourceCardId as string],
  });
}

function emitResolutionFailedLog(
  state: MatchState,
  current: { sourceCardId: CardInstanceId; sourcePlayerId: PlayerId },
  reason: string,
  operations: Operations,
): void {
  const card = state.G.cardIndex[current.sourceCardId as string];
  operations.event.emit({
    type: "actionLog",
    messageKey: "trigger.resolutionFailed",
    params: { cardName: card ? defOf(card).displayName : "Unknown card", reason },
    playerId: current.sourcePlayerId,
    category: "trigger",
    cardIds: [current.sourceCardId as string],
  });
}

function describeUnavailableTargets(ability: Ability, ctx: ResolutionContext): string {
  for (const effect of ability.effects) {
    if (!("target" in effect) || !effect.target || effect.target.selector !== "card") continue;
    const target = effect.target;
    if (resolveTarget(target, ctx).length > 0) continue;
    const type = target.cardTypes?.length === 1 ? target.cardTypes[0] : "card";
    if (target.maxPowerOfGigValueOf) {
      const gigIds = resolveTarget(
        target.maxPowerOfGigValueOf.selector === "gig"
          ? { ...target.maxPowerOfGigValueOf, amount: "all" }
          : target.maxPowerOfGigValueOf,
        ctx,
      );
      const values = gigIds.flatMap((id) => {
        const die = ctx.state.G.gigDice[id];
        return die ? [die.faceValue] : [];
      });
      if (values.length === 0) return `no friendly d20 value is available for a ${type} target`;
      return `no ${type} has power at or below the friendly d20 value ${Math.max(...values)}`;
    }
    return `no legal ${type} meets the effect's target requirements`;
  }
  return "the required target or choice is unavailable";
}

function describeRequiredTarget(target: AbilityTargetBinding["target"]): string {
  if (target.selector !== "card") return "required target";
  const type = target.cardTypes?.length === 1 ? target.cardTypes[0] : undefined;
  if (!type) return "required card";
  const words = [target.state, target.controller, type === "unit" ? "Unit" : type];
  return words.filter(Boolean).join(" ");
}

function isOptionalTrigger(state: MatchState, cardId: CardInstanceId, ability: Ability): boolean {
  const card = state.G.cardIndex[cardId as string];
  if (!card) return false;
  const def = defOf(card);
  const hasPayCost =
    ability.costs?.some((cost) => cost.cost === "payCardCost" || cost.cost === "payEddies") ===
    true;
  if (ability.trigger && hasPayCost && /\bmay pay\b/i.test(ability.text)) return true;
  if (optionalEffectsRequirePreselectedBindings(ability)) {
    return true;
  }
  return (
    card.zone === "hand" &&
    def.type === "program" &&
    ability.costs?.some((cost) => cost.cost === "payCardCost") === true
  );
}

function optionalEffectsRequirePreselectedBindings(ability: Ability): boolean {
  if (
    ability.effects.length === 0 ||
    !ability.effects.every((effect) => effect.optional === true)
  ) {
    return false;
  }
  const selectableBindingIds = new Set(
    (ability.bindings ?? [])
      .filter((binding) => isSelectableBinding(binding))
      .map((binding) => binding.id),
  );
  return ability.effects.some((effect) =>
    collectBoundSelectorIds(effect).some((id) => selectableBindingIds.has(id)),
  );
}

function collectBoundSelectorIds(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(collectBoundSelectorIds);
  if (typeof value !== "object" || value === null) return [];
  const record = value as Record<string, unknown>;
  const ownId = record.selector === "bound" && typeof record.id === "string" ? [record.id] : [];
  return [...ownId, ...Object.values(record).flatMap(collectBoundSelectorIds)];
}

function isProgramPlayAbility(
  cardId: CardInstanceId,
  _ability: Ability,
  state: MatchState,
): boolean {
  const card = state.G.cardIndex[cardId as string];
  if (!card) return false;
  return defOf(card).type === "program";
}

function bindingFeedsPaidPlayCard(ability: Ability, bindingId: string): boolean {
  return ability.effects.some((effect) => {
    if (effect.optional || effect.effect !== "playCard" || effect.free === true) return false;
    return boundTargetId(effect.target) === bindingId;
  });
}

function bindingTargetPurpose(
  ability: Ability,
  bindingId: string,
): "attachHost" | "gearToPlay" | undefined {
  for (const effect of ability.effects) {
    if (effect.effect !== "attachCard") continue;
    if (boundTargetId(effect.attachTo) === bindingId) return "attachHost";
    if (boundTargetId(effect.target) === bindingId) return "gearToPlay";
  }
  return undefined;
}

function requiresExplicitSelectableBinding(ability: Ability, bindingId: string): boolean {
  return ability.effects.some((effect) => {
    if (
      effect.effect === "adjustGig" &&
      "target" in effect &&
      boundTargetId(effect.target) === bindingId
    ) {
      return true;
    }
    if (effect.effect !== "playCard" && effect.effect !== "attachCard") {
      return false;
    }
    if (boundTargetId(effect.target) === bindingId) {
      return true;
    }
    return "attachTo" in effect && boundTargetId(effect.attachTo) === bindingId;
  });
}

function boundTargetId(target: unknown): string | null {
  if (
    target &&
    typeof target === "object" &&
    "selector" in target &&
    target.selector === "bound" &&
    "id" in target &&
    typeof target.id === "string"
  ) {
    return target.id;
  }
  return null;
}

type AbilityTargetBinding = NonNullable<Ability["bindings"]>[number];

function getSelection(target: AbilityTargetBinding["target"]) {
  if (target.selector !== "card" && target.selector !== "gig" && target.selector !== "context")
    return undefined;
  return target.selection;
}

function isSelectableBinding(binding: AbilityTargetBinding): boolean {
  return getSelection(binding.target)?.mode === "choose";
}

function getPendingSelectableBinding(
  ability: Ability,
  boundTargets: Record<string, string[]>,
): AbilityTargetBinding | undefined {
  return ability.bindings?.find(
    (binding) => isSelectableBinding(binding) && boundTargets[binding.id] === undefined,
  );
}

function findFollowingAdjustGig(
  ability: Ability,
  bindingId: string,
):
  | { direction?: string; maxAmount?: number; chooseUpTo?: boolean; effectIndex: number }
  | undefined {
  const effectIndex = ability.effects.findIndex(
    (candidate) =>
      candidate.effect === "adjustGig" &&
      "target" in candidate &&
      candidate.target?.selector === "bound" &&
      candidate.target.id === bindingId,
  );
  const effect = ability.effects[effectIndex];
  if (!effect || effect.effect !== "adjustGig") {
    return undefined;
  }
  return {
    direction: effect.direction,
    maxAmount: effect.maxAmount,
    chooseUpTo: effect.chooseUpTo,
    effectIndex,
  };
}

function getPendingSelectableCost(
  ability: Ability,
  boundTargets: Record<string, string[]>,
  ctx: ResolutionContext,
): { cost: Extract<AbilityCost, { cost: "spend" }>; bindingId: string } | undefined {
  const costs = (ability.costs ?? []) as AbilityCost[];
  for (let i = 0; i < costs.length; i++) {
    const cost = costs[i]!;
    if (cost.cost !== "spend") continue;
    if (!getSelection(cost.target)) continue;
    const bindingId = abilityCostBindingId(i);
    if ((boundTargets[bindingId]?.length ?? 0) > 0) continue;
    if (resolveSelectableCostTargets(cost, ctx).length === 0) continue;
    return { cost, bindingId };
  }
  return undefined;
}

function resolveCostTargets(
  cost: Extract<AbilityCost, { cost: "spend" }>,
  costIndex: number,
  ctx: ResolutionContext,
): string[] {
  if (getSelection(cost.target)) {
    return ctx.boundTargets[abilityCostBindingId(costIndex)] ?? [];
  }
  return resolveTarget(cost.target, ctx);
}

function resolveSelectableCostTargets(
  cost: Extract<AbilityCost, { cost: "spend" }>,
  ctx: ResolutionContext,
): string[] {
  return resolveTarget(cost.target, ctx).filter((id) => {
    const card = ctx.state.G.cardIndex[id as string];
    return card !== undefined && !card.meta.spent;
  });
}

function getAbility(
  card: import("./types/card-instance.ts").CardInstance,
  abilityIndex: number,
): Ability | undefined {
  const def = defOf(card) as import("@tcg/cyberpunk-types").StructuredCardDefinition;
  return def.abilities?.[abilityIndex];
}

function hasDrawEffect(effects: readonly Effect[]): boolean {
  for (const effect of effects) {
    if (effect.effect === "draw") return true;
    if (effect.effect === "ifYouDo") {
      if (
        hasDrawEffect([effect.doEffect]) ||
        hasDrawEffect(effect.ifEffects) ||
        hasDrawEffect(effect.elseEffects ?? [])
      ) {
        return true;
      }
    }
    if (effect.effect === "delayed" || effect.effect === "forEachFriendlyGigPair") {
      if (hasDrawEffect(effect.effects)) return true;
    }
  }
  return false;
}
