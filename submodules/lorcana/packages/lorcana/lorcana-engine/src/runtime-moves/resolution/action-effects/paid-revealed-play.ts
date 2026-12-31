import {
  createCardId,
  type CardInstanceId,
  type MoveEnumerationContext,
  type RuntimeValidationResult,
} from "#core";
import type { PlayCardEffect } from "@tcg/lorcana-types";
import type { CardPlayedPayload, PendingActionEffect } from "../../../types";
import type { EffectPlayPayment, EffectPlayPaymentPlan } from "../../../types/runtime-state";
import {
  createEffectPlayCard,
  effectPlayPaymentCandidates,
  effectPlayPaymentLabel,
  effectPlayPaymentSelections,
  effectPlayFundingCandidates,
  effectPlayPaymentAmounts,
  effectPlayHasEntryChoice,
  type EffectPaymentSelection,
} from "../../moves/core/play-card";
import {
  cloneActionResolutionInput,
  createPendingActionEffect,
  enqueuePendingActionEffect,
} from "./pending-action-effects";
import { matchesPlayableCardCriteria } from "./play-card-effect";
import { resolveTargetPlayerIds } from "./player-target-resolver";
import { markLastEffectPerformed } from "./event-snapshot-utils";
import { getCurrentSelectionTargets } from "./selection-state";
import type {
  ActionEffectResolutionOptions,
  ActionResolutionInput,
  ActionResolutionResult,
  PlayCardExecutionContext,
} from "./types";

export function isPaidRevealedPlay(effect: PlayCardEffect): boolean {
  return (
    effect.from === "revealed" &&
    effect.cost !== "free" &&
    effect.free !== true &&
    effect.cost !== "reduced" &&
    effect.reducedBy === undefined
  );
}

export function validateEffectPlayPayment(
  ctx: MoveEnumerationContext,
  payment: EffectPlayPayment,
): RuntimeValidationResult {
  if (ctx.playerId !== payment.playerId)
    return {
      valid: false,
      error: "Only the payer can choose this payment",
      errorCode: "WRONG_PAYMENT_PLAYER",
    };
  const args = payment.args;
  const move = createEffectPlayCard({
    cardId: args.cardId,
    playerId: payment.playerId,
    sourceZone: payment.sourceZone,
  });
  return (
    move.validate?.({ ...ctx, input: { args }, args, params: args, validationMode: "final" }) ?? {
      valid: false,
      error: "Missing play validation",
      errorCode: "MISSING_PLAY_VALIDATION",
    }
  );
}

const methods = [
  { cost: "standard", label: "Pay ink" },
  { cost: "shift", shift: "ink", label: "Shift" },
  { cost: "shift", shift: "discard", label: "Shift by discarding" },
  {
    cost: "shift",
    shift: "deck-bottom",
    label: "Shift by putting cards on the bottom of your deck",
  },
  { cost: "sing", label: "Sing" },
  { cost: "singTogether", label: "Sing Together" },
  { cost: "sacrifice", label: "Banish an item to play" },
  { cost: "exert-items", label: "Exert four items to play" },
  { cost: "put-on-deck-bottom", label: "Put a Toy on the bottom of your deck to play" },
] as const;

/** One validated witness per method, not every possible subset of payment cards. */
export function getRevealedPlayPayments(
  ctx: MoveEnumerationContext,
  cardPlayed: CardPlayedPayload,
  effect: PlayCardEffect,
  input: ActionResolutionInput,
  firstOnly = false,
): EffectPlayPayment[] {
  const players = resolveTargetPlayerIds(
    ctx,
    cardPlayed,
    effect.target ?? "CONTROLLER",
    input.targets,
  );
  const results: EffectPlayPayment[] = [];
  for (const playerId of players) {
    const playerCtx = { ...ctx, playerId };
    for (const cardId of input.eventSnapshot?.revealedCardIds ?? []) {
      const sourceZone = ctx.framework.zones.getCardZone(cardId);
      if (
        !sourceZone ||
        sourceZone.split(":")[0] !== "deck" ||
        ctx.framework.zones.getCardOwner(cardId) !== playerId ||
        !matchesPlayableCardCriteria(playerCtx, cardPlayed, cardId, effect, input)
      )
        continue;
      for (const method of methods) {
        if (effect.playMethod === "standard" && method.cost === "shift") continue;
        if (effect.playMethod === "shift" && method.cost !== "shift") continue;
        for (const args of effectPlayPaymentCandidates(
          playerCtx,
          cardId,
          method.cost,
          "shift" in method ? method.shift : undefined,
        )) {
          const payment = { playerId, sourceZone, args, label: method.label };
          if (!validateEffectPlayPayment(playerCtx, payment).valid) continue;
          results.push(payment);
          if (firstOnly) return results;
          break;
        }
      }
    }
  }
  return results;
}

function applySelection(
  payment: EffectPlayPayment,
  field: EffectPaymentSelection["field"],
  cards: CardInstanceId[],
  enterPlayExerted?: boolean,
): EffectPlayPayment {
  if (field === "entryMode") return { ...payment, enterPlayExerted };
  const args = payment.args;
  switch (args.cost) {
    case "shift":
      if (field === "shiftTargets")
        return {
          ...payment,
          args: { ...args, shiftTarget: cards[0]!, additionalShiftTargets: cards.slice(1) },
        };
      if (field === "discardCards") return { ...payment, args: { ...args, discardCards: cards } };
      if (field === "deckBottomTargets")
        return { ...payment, args: { ...args, deckBottomTargets: cards } };
      break;
    case "sing":
      if (field === "singer") return { ...payment, args: { ...args, singer: cards[0]! } };
      break;
    case "singTogether":
      if (field === "singers") return { ...payment, args: { ...args, singers: cards } };
      break;
    case "sacrifice":
      if (field === "sacrificeTarget")
        return { ...payment, args: { ...args, sacrificeTarget: cards[0]! } };
      break;
    case "exert-items":
      if (field === "exertTargets") return { ...payment, args: { ...args, exertTargets: cards } };
      break;
    case "put-on-deck-bottom":
      if (field === "deckBottomTarget")
        return { ...payment, args: { ...args, deckBottomTarget: cards[0]! } };
      break;
  }
  throw new Error("Payment selection does not match its cost");
}

function fundingOptions(
  ctx: MoveEnumerationContext,
  payment: EffectPlayPayment,
): EffectPlayPayment[] {
  return [...effectPlayFundingCandidates(ctx, payment.args)].flatMap((args) => {
    const candidate = {
      ...payment,
      args,
      stage: "execute" as const,
      label: effectPlayPaymentLabel(ctx, args),
    };
    return validateEffectPlayPayment(ctx, candidate).valid ? [candidate] : [];
  });
}

export function validateEffectPaymentSelection(
  ctx: MoveEnumerationContext,
  plan: EffectPlayPaymentPlan,
  input: ActionResolutionInput,
): RuntimeValidationResult {
  const selection = plan.remaining[0];
  if (!selection)
    return {
      valid: false,
      error: "No payment selection is pending",
      errorCode: "INVALID_PAYMENT_SELECTION",
    };
  if (selection.field === "entryMode" && typeof input.enterPlayExerted !== "boolean")
    return {
      valid: false,
      error: "Choose ready or exerted entry",
      errorCode: "ENTRY_MODE_REQUIRED",
    };
  const selected = getCurrentSelectionTargets(input);
  const allowed = new Set<string>(selection.cards);
  if (
    selected.length < selection.min ||
    selected.length > selection.max ||
    new Set(selected).size !== selected.length ||
    selected.some((id) => !allowed.has(id))
  )
    return {
      valid: false,
      error: "Choose the required payment cards",
      errorCode: "INVALID_PAYMENT_SELECTION",
    };
  const payment = applySelection(
    plan.payment,
    selection.field,
    selected.map(createCardId),
    input.enterPlayExerted,
  );
  if (fundingOptions(ctx, payment).length === 0)
    return {
      valid: false,
      error: "That payment cannot be paid in full",
      errorCode: "UNPAYABLE_CARD_PLAY",
    };
  return { valid: true };
}

function queue(
  ctx: PlayCardExecutionContext,
  cardPlayed: CardPlayedPayload,
  effect: PlayCardEffect,
  input: ActionResolutionInput,
  options: ActionEffectResolutionOptions | undefined,
  payments: EffectPlayPayment[] | undefined,
  plan: EffectPlayPaymentPlan | undefined,
): ActionResolutionResult {
  const payment = plan?.payment ?? payments?.[0];
  if (!payment) throw new Error("Missing payment plan");
  const selection = plan?.remaining[0];
  const original = input.playCardPaymentOriginalSelection ?? {
    targets: input.targets,
    currentTargets: input.currentTargets,
    contextTargets: input.contextTargets,
  };
  const pendingEffect = createPendingActionEffect(ctx, {
    kind: selection ? "target-selection" : "choice-selection",
    sourceCardId: cardPlayed.cardId,
    controllerId: cardPlayed.playerId,
    chooserId: payment.playerId,
    cardPlayed,
    effect,
    abilityIndex: options?.sourceAbilityIndex,
    continuation: options?.continuation,
    resolutionInput: {
      ...input,
      targets: undefined,
      currentTargets: undefined,
      contextTargets: undefined,
      choiceIndex: undefined,
      playCardPayments: payments,
      playCardPaymentPlan: plan,
      playCardPaymentOriginalSelection: original,
    },
    selectionContext: selection
      ? {
          origin: "pending-effect",
          requestId: "",
          purpose: "card-play-payment",
          kind: "target-selection",
          sourceCardId: cardPlayed.cardId,
          chooserId: payment.playerId,
          currentSelection: {},
          submitField: "targets",
          targetDsl: [],
          cardCandidateIds: selection.cards,
          playerCandidateIds: [],
          allowedZones: [selection.zone],
          minSelections: selection.min,
          maxSelections: selection.max,
          ordered: selection.field === "deckBottomTargets",
          autoRejected: false,
          promptLabel: selection.label,
          paymentField: selection.field,
          ...(selection.field === "entryMode"
            ? { playCardEntryModeCandidateIds: selection.cards }
            : {}),
        }
      : {
          origin: "pending-effect",
          requestId: "",
          purpose: "card-play-payment",
          kind: "choice-selection",
          sourceCardId: cardPlayed.cardId,
          chooserId: payment.playerId,
          currentSelection: {},
          submitField: "choiceIndex",
          options: payments!.map((p, index) => ({
            index,
            label: p.label,
            legal: true,
            payment: {
              kind: p.stage === "execute" ? "funding" : "method",
              cost: p.args.cost,
              ...(p.args.cost === "shift" && p.args.discardCards
                ? { shift: "discard" as const }
                : p.args.cost === "shift" && p.args.deckBottomTargets
                  ? { shift: "deck-bottom" as const }
                  : {}),
              ...effectPlayPaymentAmounts({ ...ctx, playerId: p.playerId }, p.args),
            },
          })),
        },
  });
  enqueuePendingActionEffect(ctx, pendingEffect);
  return { status: "suspended", pendingEffect };
}

function execute(
  ctx: PlayCardExecutionContext,
  payment: EffectPlayPayment,
  effect: PlayCardEffect,
  input: ActionResolutionInput,
  cardPlayed: CardPlayedPayload,
  options?: ActionEffectResolutionOptions,
): ActionResolutionResult {
  const playerCtx = { ...ctx, playerId: payment.playerId };
  const validation = validateEffectPlayPayment(playerCtx, payment);
  if (!validation.valid)
    throw new Error(`Granted play payment is no longer legal: ${validation.errorCode}`);
  const move = createEffectPlayCard({
    cardId: payment.args.cardId,
    playerId: payment.playerId,
    sourceZone: payment.sourceZone,
    entersExerted: effect.entersExerted,
  });
  const args = {
    ...payment.args,
    ...(payment.enterPlayExerted !== undefined
      ? { enterPlayExerted: payment.enterPlayExerted }
      : input.enterPlayExerted !== undefined
        ? { enterPlayExerted: input.enterPlayExerted }
        : {}),
  };
  const before = ctx.G.pendingEffects.length;
  if (effect.afterPlay)
    ctx.cards.patchMeta(payment.args.cardId, { afterPlayDestination: effect.afterPlay });
  move.execute({ ...playerCtx, input: { args }, args, params: args });
  Object.assign(
    input,
    input.playCardPaymentOriginalSelection ?? {
      targets: undefined,
      currentTargets: undefined,
      contextTargets: undefined,
    },
  );
  delete input.playCardPayments;
  delete input.playCardPaymentPlan;
  delete input.playCardPaymentOriginalSelection;
  delete input.choiceIndex;
  input.eventSnapshot ??= {};
  input.eventSnapshot.chosenCardId = payment.args.cardId;
  markLastEffectPerformed(input.eventSnapshot, true);
  const pendingEffect: PendingActionEffect | undefined =
    ctx.G.pendingEffects.length > before ? ctx.G.pendingEffects.at(-1) : undefined;
  if (
    pendingEffect &&
    (cardPlayed.cardType === "action" || (options?.continuation?.remainingEffects?.length ?? 0) > 0)
  ) {
    pendingEffect.parentPlayContinuations = [
      ...(pendingEffect.parentPlayContinuations ?? []),
      {
        cardPlayed: {
          ...cardPlayed,
          singerIds: cardPlayed.singerIds ? [...cardPlayed.singerIds] : undefined,
        },
        resolutionInput: cloneActionResolutionInput(input),
        continuation: options?.continuation,
        abilityIndex: options?.sourceAbilityIndex,
      },
    ];
  }
  return pendingEffect ? { status: "suspended", pendingEffect } : { status: "resolved" };
}

export function resolvePaidRevealedPlay(
  ctx: PlayCardExecutionContext,
  cardPlayed: CardPlayedPayload,
  effect: PlayCardEffect,
  input: ActionResolutionInput,
  options?: ActionEffectResolutionOptions,
): ActionResolutionResult {
  let payment: EffectPlayPayment | undefined;
  let remaining: EffectPaymentSelection[];
  if (input.playCardPaymentPlan) {
    const plan = input.playCardPaymentPlan;
    payment = applySelection(
      plan.payment,
      plan.remaining[0]!.field,
      getCurrentSelectionTargets(input).map(createCardId),
      input.enterPlayExerted,
    );
    remaining = plan.remaining.slice(1);
  } else {
    const saved = input.playCardPayments;
    const payments = saved ?? getRevealedPlayPayments(ctx, cardPlayed, effect, input);
    if (!payments.length) {
      markLastEffectPerformed(input.eventSnapshot, false);
      return { status: "resolved" };
    }
    payment = saved
      ? payments[input.choiceIndex ?? -1]
      : payments.length === 1
        ? payments[0]
        : undefined;
    if (!payment) return queue(ctx, cardPlayed, effect, input, options, payments, undefined);
    if (payment.stage === "execute")
      return execute(ctx, payment, effect, input, cardPlayed, options);
    remaining = effectPlayPaymentSelections({ ...ctx, playerId: payment.playerId }, payment.args);
    if (
      !effect.entersExerted &&
      input.enterPlayExerted === undefined &&
      effectPlayHasEntryChoice({ ...ctx, playerId: payment.playerId }, payment.args)
    ) {
      remaining.unshift({
        field: "entryMode",
        cards: [payment.args.cardId],
        zone: "deck",
        min: 1,
        max: 1,
        label: "Choose ready or exerted entry",
      });
    }
  }
  while (remaining.length) {
    const selection = remaining[0]!;
    if (
      selection.field !== "entryMode" &&
      !(selection.field === "deckBottomTargets" && selection.cards.length > 1) &&
      selection.cards.length === selection.min &&
      selection.min === selection.max
    ) {
      payment = applySelection(payment, selection.field, selection.cards);
      remaining = remaining.slice(1);
    } else return queue(ctx, cardPlayed, effect, input, options, undefined, { payment, remaining });
  }
  const funded = fundingOptions({ ...ctx, playerId: payment.playerId }, payment);
  if (funded.length === 1) return execute(ctx, funded[0]!, effect, input, cardPlayed, options);
  if (funded.length === 0) throw new Error("A selected payment has no legal funding");
  return queue(ctx, cardPlayed, effect, input, options, funded, undefined);
}
