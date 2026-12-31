import {
  isGrandArchiveCounterCostSelection,
  isGrandArchiveMemoryCostSelection,
  type GrandArchiveCostSelection,
} from "../../commands/commands.ts";
import { grandArchiveEffectSourceIdentity } from "../effects/evaluation.ts";
import {
  grandArchiveSelectionMeetsAggregate,
  grandArchiveSelectionNumericProperty,
} from "./selection-values.ts";
import type {
  GrandArchiveAbilityCost,
  GrandArchiveSelectionCount,
  GrandArchiveKeyword,
} from "@tcg/grand-archive-types";
import { grandArchiveMasteryCounterCount, grandArchivePlayerMastery } from "../../game/mastery.ts";
import {
  assertGrandArchiveSacrificeGroup,
  grandArchiveMaximumSacrificeGroupSize,
} from "../../game/link.ts";
import {
  deriveGrandArchiveCharacteristics,
  grandArchiveObjectCurrentCharacteristics,
} from "../../rules/state/continuous.ts";
import type {
  GrandArchiveCommand,
  GrandArchiveCostPaymentOrder,
  GrandArchiveReservePaymentSource,
} from "../../commands/commands.ts";
import type { GrandArchiveProposedEvent } from "../../kernel/events.ts";
import {
  evaluateGrandArchiveAmount,
  evaluateGrandArchiveCondition,
  grandArchiveCounterKey,
  grandArchiveObjectCounterCount,
  matchesGrandArchiveCardFilter,
  resolveGrandArchivePlayers,
  resolveGrandArchiveSubjectObjects,
  GrandArchiveUnsupportedRuleError,
  type GrandArchiveEvaluationContext,
} from "../effects/evaluation.ts";
import type { GrandArchiveObjectId, GrandArchivePlayerId } from "../../game/identity.ts";
import { grandArchiveObjectHasActiveKeyword } from "../../rules/abilities/intrinsic-keywords.ts";
import { GrandArchiveTransactionKernel } from "../../kernel/kernel.ts";
import type { GrandArchiveMatchProgram } from "../../kernel/match-program.ts";
import type { GrandArchiveMatchState } from "../../game/model.ts";
import {
  assertMemoryMethod,
  declaredMemoryObjects,
  declaredMemoryPaymentEvents,
  eligibleMemorySources,
} from "./memory-payment.ts";
import { shuffleGrandArchiveObjects } from "../../game/random.ts";
import {
  collectGrandArchiveActionRules,
  grandArchiveActionIsForbidden,
  grandArchivePlayerActionIsForbidden,
} from "../../rules/state/rule-modifications.ts";

type BrewKeyword = Extract<GrandArchiveKeyword, { readonly name: "brew" }>;
/** Payment-only composition. Brew is not a printed ability-cost DSL node. */
export type GrandArchivePayableCost =
  | GrandArchiveAbilityCost
  | {
      readonly kind: "pay-reserve-with-counters";
      readonly cost: Extract<GrandArchiveAbilityCost, { readonly kind: "pay-reserve" }>;
      readonly method: import("../../game/model.ts").GrandArchiveReserveCounterPayment;
    }
  | {
      readonly kind: "optional";
      readonly cost: GrandArchivePayableCost;
      readonly bindPaidAs: string;
    }
  | {
      readonly kind: "brew";
      readonly keywords: readonly BrewKeyword[];
      readonly ingredientIds?: readonly GrandArchiveObjectId[];
    }
  | { readonly kind: "all" | "one-of"; readonly costs: readonly GrandArchivePayableCost[] }
  | {
      readonly kind: "pay-reserve-with-kindle";
      readonly cost: Extract<GrandArchiveAbilityCost, { readonly kind: "pay-reserve" }>;
      readonly maximum: number;
      readonly selectedIds?: readonly GrandArchiveObjectId[];
    };

/** Replace reserve payment, including additional reserve, without changing other costs. */
export function replaceGrandArchiveReservePayments(
  cost: GrandArchivePayableCost,
  method: import("../../game/model.ts").GrandArchiveReserveCounterPayment,
): GrandArchivePayableCost {
  switch (cost.kind) {
    case "pay-reserve":
      return { kind: "pay-reserve-with-counters", cost, method };
    case "pay-reserve-with-kindle":
      return { kind: "pay-reserve-with-counters", cost: cost.cost, method };
    case "all":
    case "one-of":
      return {
        ...cost,
        costs: cost.costs.map((child) => replaceGrandArchiveReservePayments(child, method)),
      };
    case "optional":
      return { ...cost, cost: replaceGrandArchiveReservePayments(cost.cost, method) };
    default:
      return cost;
  }
}

export function combineGrandArchivePaymentCosts(
  costs: readonly GrandArchivePayableCost[],
): GrandArchivePayableCost | undefined {
  return costs.length > 1 ? { kind: "all", costs } : costs[0];
}

export interface GrandArchiveCostPaymentSelection {
  readonly reservePayment?: readonly GrandArchiveReservePaymentSource[];
  readonly costSelections?: readonly GrandArchiveCostSelection[];
  readonly costPaymentOrders?: readonly GrandArchiveCostPaymentOrder[];
  readonly costOptionIndex?: number;
  readonly payOptionalCost?: boolean;
}

type PaymentCommand =
  | GrandArchiveCostPaymentSelection
  | Extract<
      GrandArchiveCommand,
      { readonly move: "activate-ability" | "activate-card" | "bestow-boon" | "materialize" }
    >;

export interface GrandArchiveCostPaymentResult {
  readonly events: readonly GrandArchiveProposedEvent[];
  readonly paidBindings: GrandArchiveEvaluationContext["bindings"];
  /** Number of concrete objects or counters consumed by this structured payment. */
  readonly paidUnits: number;
}

export interface GrandArchiveContextualCost {
  readonly cost: GrandArchiveAbilityCost;
  readonly evaluation: GrandArchiveEvaluationContext;
  readonly payerId: GrandArchivePlayerId;
}

export type GrandArchiveCostPreviewStep = {
  readonly id: string;
  readonly status: "complete" | "missing" | "invalid";
} & (
  | {
      readonly kind: "reserve-payment";
      readonly startIndex: number;
      readonly amount: number;
      readonly candidates: readonly GrandArchiveReservePaymentSource[];
    }
  | {
      readonly kind: "cost-selection";
      readonly selectionIndex: number;
      readonly cost: GrandArchiveAbilityCost;
      readonly candidateIds: readonly GrandArchiveObjectId[];
      readonly minimum: number;
      readonly maximum?: number;
      readonly allowRepeated: boolean;
      readonly counterAmounts?: readonly {
        readonly objectId: GrandArchiveObjectId;
        readonly maximum: number;
      }[];
    }
  | {
      readonly kind: "cost-order";
      readonly path: readonly number[];
      readonly costs: readonly GrandArchivePayableCost[];
    }
  | {
      readonly kind:
        | "brew-payment"
        | "kindle-payment"
        | "floating-memory-payment"
        | "memory-source-payment";
      /** Field objects among candidateIds. Other memory candidates are in the graveyard. */
      readonly activeCandidateIds?: readonly GrandArchiveObjectId[];
      readonly candidateIds: readonly GrandArchiveObjectId[];
      readonly minimum: number;
      readonly maximum: number;
    }
  | {
      readonly kind: "contribution-choice";
      readonly options: readonly {
        readonly ruleId: string;
        readonly sourceId?: GrandArchiveObjectId;
        readonly cost?: GrandArchiveAbilityCost;
        readonly costKind: "reserve" | "memory";
      }[];
    }
  | { readonly kind: "memory-payment"; readonly amount: number }
  | {
      readonly kind: "memory-cost";
      readonly activeCandidateIds?: readonly GrandArchiveObjectId[];
      readonly selectionIndex: number;
      readonly amount: number;
      readonly candidateIds: readonly GrandArchiveObjectId[];
      readonly minimum: number;
      readonly maximum: number;
    }
  | {
      readonly kind: "cost-option";
      readonly costs: readonly GrandArchivePayableCost[];
      readonly labels?: readonly string[];
    }
  | { readonly kind: "optional-cost"; readonly cost: GrandArchivePayableCost }
);

export interface GrandArchiveCostPreview {
  /** Ready without sampling a terminal random payment; callers must not probe it. */
  readonly requiresRandomMemoryCommit?: true;
  readonly status: "ready" | "incomplete" | "invalid" | "unavailable";
  readonly steps: readonly GrandArchiveCostPreviewStep[];
  readonly message?: string;
}
interface CostPreviewObserver {
  readonly allowTerminalRandomMemory: boolean;
  readonly randomMemory: () => void;
  readonly visibleObjectIds: ReadonlySet<GrandArchiveObjectId>;
  readonly step: (step: GrandArchiveCostPreviewStep) => void;
}
class MissingCostPreviewInput extends Error {}

interface CostCursor {
  uncommittedRandomMemory?: true;
  readonly preview?: CostPreviewObserver;
  reservePaymentIndex: number;
  selectionIndex: number;
  readonly reservePayment: readonly GrandArchiveReservePaymentSource[];
  readonly costSelections: readonly GrandArchiveCostSelection[];
  readonly costPaymentOrders: ReadonlyMap<string, GrandArchiveCostPaymentOrder>;
  readonly usedCostPaymentOrders: Set<string>;
  readonly events: GrandArchiveProposedEvent[];
  readonly bindings: Record<
    string,
    import("../effects/evaluation.ts").GrandArchiveExecutionBinding
  >;
  previewState: GrandArchiveMatchState;
  random: import("../../game/model.ts").GrandArchiveRandomState;
  paidUnits: number;
}

const paymentPreviewKernel = new GrandArchiveTransactionKernel();

function appendPaymentEvents(
  cursor: CostCursor,
  events: readonly GrandArchiveProposedEvent[],
): void {
  for (const event of events) {
    cursor.events.push(event);
    cursor.previewState = paymentPreviewKernel.transact(cursor.previewState, [event]).state;
  }
}

function paymentMethodIsForbidden(
  evaluation: GrandArchiveEvaluationContext,
  objectId: GrandArchiveObjectId,
  paymentMethodKind: "remove-counter" | "rest",
  counter?: string,
): boolean {
  const object = evaluation.state.objects[objectId];
  if (!object) return false;
  return collectGrandArchiveActionRules({
    action: "pay-cost",
    activationKind: "ability",
    paymentMethodKind,
    ...(counter ? { counter } : {}),
    playerId: evaluation.controllerId,
    candidateId: object.id,
    fromZone: object.zone,
    evaluation: { ...evaluation, candidateId: object.id },
  }).some((rule) => rule.effect.mode === "forbid");
}

export interface GrandArchiveReserveCostPaymentResult {
  readonly events: readonly GrandArchiveProposedEvent[];
  readonly nextIndex: number;
}

export function grandArchiveReservePaymentSourceId(
  source: GrandArchiveReservePaymentSource,
): GrandArchiveObjectId {
  switch (source.kind) {
    case "card":
      return source.cardId;
    case "reservable":
      return source.objectId;
    default:
      return assertNever(source);
  }
}

export function assertGrandArchiveReservePaymentDistinct(
  payment: readonly GrandArchiveReservePaymentSource[],
): void {
  const ids = payment.map(grandArchiveReservePaymentSourceId);
  if (new Set(ids).size !== ids.length) {
    throw new Error("An object cannot pay more than one unit of the same reserve payment");
  }
}

function availableReservePaymentSource(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
  objectId: GrandArchiveObjectId,
  excludedCardId?: GrandArchiveObjectId,
): GrandArchiveReservePaymentSource | undefined {
  const object = state.objects[objectId];
  if (!object) return undefined;
  if (object.zone === "hand" && object.ownerId === playerId && object.id !== excludedCardId) {
    return { kind: "card", cardId: object.id };
  }
  if (
    object.zone === "field" &&
    object.controllerId === playerId &&
    !object.states.has("rested") &&
    grandArchiveObjectHasActiveKeyword(program, state, object, "reservable")
  ) {
    return { kind: "reservable", objectId: object.id };
  }
  return undefined;
}

/** Available identities, without enumerating payment combinations. The full
 * command must still validate costs against its payment preview state. */
export function listGrandArchiveReservePaymentSources(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
  excludedCardId?: GrandArchiveObjectId,
): readonly GrandArchiveReservePaymentSource[] {
  return Object.values(state.objects).flatMap((object) => {
    const source = availableReservePaymentSource(
      program,
      state,
      playerId,
      object.id,
      excludedCardId,
    );
    return source ? [source] : [];
  });
}

/**
 * Consumes an ordered portion of one declared reserve payment. A unit is paid
 * either by reserving another hand card or by resting a ready Reservable object.
 */
export function payGrandArchiveReserveCost(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: import("../../game/identity.ts").GrandArchivePlayerId,
  payment: readonly GrandArchiveReservePaymentSource[],
  amount: number,
  startIndex = 0,
  excludedCardId?: GrandArchiveObjectId,
  activationCardId?: GrandArchiveObjectId,
): GrandArchiveReserveCostPaymentResult {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new Error("A reserve cost must be a non-negative integer");
  }
  const selected = payment.slice(startIndex, startIndex + amount);
  if (selected.length !== amount) {
    throw new Error(`Reserve payment requires exactly ${amount} payment sources`);
  }
  const events = selected.map((source): GrandArchiveProposedEvent => {
    switch (source.kind) {
      case "card": {
        const object = state.objects[source.cardId];
        if (
          !object ||
          availableReservePaymentSource(program, state, playerId, object.id, excludedCardId)
            ?.kind !== "card"
        ) {
          throw new Error("Reserve payment cards must be other cards in the payer's hand");
        }
        return {
          type: "object-moved",
          objectId: object.id,
          from: "hand",
          to: "memory",
          actorId: playerId,
          cause: { kind: "rule", rule: "pay-reserve-cost" },
        };
      }
      case "reservable": {
        const object = state.objects[source.objectId];
        if (
          !object ||
          availableReservePaymentSource(program, state, playerId, object.id, excludedCardId)
            ?.kind !== "reservable"
        ) {
          throw new Error(
            "Reservable payment sources must be ready field objects controlled by the payer with active Reservable",
          );
        }
        return {
          type: "object-state-changed",
          objectId: object.id,
          state: "rested",
          value: true,
          actorId: playerId,
          cause: {
            kind: "cost-payment",
            costKind: "reserve",
            ...(activationCardId ? { activationCardId } : {}),
          },
        };
      }
      default:
        return assertNever(source);
    }
  });
  return { events, nextIndex: startIndex + amount };
}

function selectionBounds(
  count: GrandArchiveSelectionCount,
  evaluation: GrandArchiveEvaluationContext,
): { readonly minimum: number; readonly maximum: number } {
  switch (count.kind) {
    case "exactly": {
      const amount = evaluateGrandArchiveAmount(count.amount, evaluation);
      return { minimum: amount, maximum: amount };
    }
    case "up-to":
      return { minimum: 0, maximum: evaluateGrandArchiveAmount(count.amount, evaluation) };
    case "at-least":
      return {
        minimum: evaluateGrandArchiveAmount(count.amount, evaluation),
        maximum: Number.POSITIVE_INFINITY,
      };
    case "between":
      return {
        minimum: evaluateGrandArchiveAmount(count.minimum, evaluation),
        maximum: evaluateGrandArchiveAmount(count.maximum, evaluation),
      };
    case "all":
    case "any-number":
      return { minimum: 0, maximum: Number.POSITIVE_INFINITY };
    case "conditional":
      return selectionBounds(
        evaluateGrandArchiveCondition(count.condition, evaluation) ? count.then : count.else,
        evaluation,
      );
    default:
      return assertNever(count);
  }
}

function characteristicValues(
  objectId: GrandArchiveObjectId,
  characteristic: "name" | "type" | "class" | "element" | "subtype",
  evaluation: GrandArchiveEvaluationContext,
): readonly string[] {
  const object = evaluation.state.objects[objectId];
  if (!object) return [];
  const characteristics = deriveGrandArchiveCharacteristics(object, evaluation);
  switch (characteristic) {
    case "name":
      return characteristics.names;
    case "type":
      return characteristics.types;
    case "class":
      return characteristics.classes;
    case "element":
      return characteristics.elements;
    case "subtype":
      return characteristics.subtypes;
    default:
      return assertNever(characteristic);
  }
}

type SelectionCost = Extract<
  GrandArchiveAbilityCost,
  {
    readonly kind:
      | "select-and-sacrifice"
      | "select-and-rest"
      | "select-and-move"
      | "select-and-remove-counters"
      | "select-and-reveal"
      | "reveal";
  }
>;

function eligibleCostObjects(cost: SelectionCost, evaluation: GrandArchiveEvaluationContext) {
  const players = resolveGrandArchivePlayers(cost.player, evaluation);
  return Object.values(evaluation.state.objects).filter((object) => {
    if (cost.kind === "select-and-sacrifice" || cost.kind === "select-and-rest") {
      return (
        object.zone === "field" &&
        players.includes(object.controllerId) &&
        (cost.kind !== "select-and-sacrifice" ||
          !grandArchiveObjectHasActiveKeyword(
            evaluation.program,
            evaluation.state,
            object,
            "immortality",
          )) &&
        (!cost.filter || matchesGrandArchiveCardFilter(object, cost.filter, evaluation)) &&
        (cost.kind !== "select-and-rest" || !object.states.has("rested"))
      );
    }
    if (cost.kind === "select-and-move") {
      if (object.zone !== cost.from) return false;
      if (cost.host) {
        const hosts = resolveGrandArchiveSubjectObjects(cost.host, evaluation);
        if (!object.hostId || !hosts.some((host) => host.id === object.hostId)) return false;
      }
      const related =
        cost.relationship === "owned-by"
          ? players.includes(object.ownerId)
          : cost.relationship === "lineage-of"
            ? (() => {
                const host = object.hostId ? evaluation.state.objects[object.hostId] : undefined;
                return (
                  object.zone === "inner-lineage" &&
                  host !== undefined &&
                  players.includes(host.controllerId)
                );
              })()
            : players.includes(object.controllerId);
      return (
        related && (!cost.filter || matchesGrandArchiveCardFilter(object, cost.filter, evaluation))
      );
    }
    if (cost.kind === "select-and-remove-counters") {
      const subjects = cost.subject
        ? resolveGrandArchiveSubjectObjects(cost.subject, evaluation)
        : undefined;
      return (
        (!subjects || subjects.some((subject) => subject.id === object.id)) &&
        players.includes(object.controllerId) &&
        (!cost.objectFilter ||
          matchesGrandArchiveCardFilter(object, cost.objectFilter, evaluation)) &&
        grandArchiveObjectCounterCount(object, cost.counter) > 0
      );
    }
    if (cost.kind === "reveal") {
      return (
        object.zone === cost.from &&
        players.includes(object.ownerId) &&
        (!cost.filter || matchesGrandArchiveCardFilter(object, cost.filter, evaluation))
      );
    }
    if (cost.relationship === "banished-by") {
      const hosts = cost.host ? resolveGrandArchiveSubjectObjects(cost.host, evaluation) : [];
      if (hosts.length === 0) {
        throw new GrandArchiveUnsupportedRuleError("banished-by cost without a host");
      }
      return (
        object.zone === cost.from &&
        object.banishedBy !== undefined &&
        hosts.some(
          (host) =>
            host.id === object.banishedBy?.sourceId &&
            host.incarnation === object.banishedBy.sourceIncarnation,
        ) &&
        players.includes(object.ownerId) &&
        (!cost.filter || matchesGrandArchiveCardFilter(object, cost.filter, evaluation))
      );
    }
    return (
      object.zone === cost.from &&
      (cost.relationship === "zone-of"
        ? players.includes(object.ownerId)
        : players.includes(object.controllerId)) &&
      (!cost.filter || matchesGrandArchiveCardFilter(object, cost.filter, evaluation))
    );
  });
}

/**
 * Keep a representative payment for each attainable total. The longest
 * representative also meets an "at least" count if any payment can. Iterate
 * a snapshot so even a zero-cost card is selected at most once.
 */
function totalPriceSelection(
  cost: Extract<GrandArchiveAbilityCost, { kind: "select-and-move" }>,
  evaluation: GrandArchiveEvaluationContext,
): readonly GrandArchiveCostPaymentSelection[] {
  const constraint = cost.aggregateConstraint;
  if (
    !constraint ||
    constraint.operation !== "sum" ||
    constraint.property !== "reserve-cost" ||
    constraint.basis !== "base" ||
    constraint.operator !== "eq" ||
    typeof constraint.value !== "number" ||
    cost.count.kind !== "at-least" ||
    typeof cost.count.amount !== "number" ||
    cost.distinctBy ||
    cost.random ||
    cost.host
  )
    return [];
  const target = constraint.value;
  const byTotal = new Map<number, readonly GrandArchiveObjectId[]>([[0, []]]);
  for (const candidate of eligibleCostObjects(cost, evaluation)) {
    if (candidate.id === evaluation.sourceId) continue;
    const value = grandArchiveSelectionNumericProperty(
      candidate,
      constraint.property,
      constraint.basis,
      evaluation,
    );
    if (value === undefined || value < 0 || value > target) continue;
    for (const [total, selection] of [...byTotal]) {
      const next = total + value;
      if (next > target || (byTotal.get(next)?.length ?? 0) > selection.length) continue;
      const ids = [...selection, candidate.id];
      if (next === target && ids.length >= cost.count.amount) return [{ costSelections: [ids] }];
      byTotal.set(next, ids);
    }
  }
  return [];
}

/**
 * Try legal sizes of a fixed reserve price plus one selection before the
 * bounded search enumerates arbitrary object IDs. A long deck must not
 * crowd out the only eligible Specter in the graveyard, for example.
 * Admission still checks costs, modifiers and the order of payment.
 */
export function grandArchiveReserveAndSelectionExamples(
  cost: GrandArchiveAbilityCost | undefined,
  evaluation: GrandArchiveEvaluationContext,
  limit: number,
): readonly GrandArchiveCostPaymentSelection[] {
  if (limit < 1) return [];
  if (cost?.kind === "select-and-move" && cost.player === "controller") {
    if (cost.aggregateConstraint) return totalPriceSelection(cost, evaluation);
    if (
      cost.count.kind === "exactly" &&
      typeof cost.count.amount === "number" &&
      cost.count.amount === 1 &&
      !cost.host &&
      !cost.random
    ) {
      return eligibleCostObjects(cost, evaluation)
        .filter((object) => object.id !== evaluation.sourceId)
        .slice(0, limit)
        .map((object) => ({ costSelections: [[object.id]] }));
    }
    return [];
  }
  if (cost?.kind !== "all" || cost.costs.length !== 2) return [];
  const [a, b] = cost.costs;
  const price = a.kind === "pay-reserve" ? a : b;
  const select = a.kind === "pay-reserve" ? b : a;
  if (
    price?.kind !== "pay-reserve" ||
    typeof price.amount !== "number" ||
    !select ||
    (select.kind !== "select-and-move" &&
      select.kind !== "select-and-rest" &&
      select.kind !== "select-and-sacrifice") ||
    select.player !== "controller" ||
    select.count.kind !== "exactly" ||
    select.count.amount !== 1 ||
    (select.kind === "select-and-move" &&
      (select.random || select.host || select.aggregateConstraint))
  )
    return [];
  const { program, state, controllerId, sourceId } = evaluation;
  const sources = listGrandArchiveReservePaymentSources(program, state, controllerId, sourceId);
  const out: GrandArchiveCostPaymentSelection[] = [];
  for (const candidate of eligibleCostObjects(select, evaluation)) {
    if (candidate.id === sourceId && candidate.zone !== "field") continue;
    const reservePayment = sources
      .filter((p) => grandArchiveReservePaymentSourceId(p) !== candidate.id)
      .slice(0, price.amount);
    out.push({ reservePayment, costSelections: [[candidate.id]] });
    if (out.length >= limit) break;
  }
  return out;
}

function counterPaymentSource(
  cost: Extract<GrandArchivePayableCost, { kind: "pay-reserve-with-counters" }>,
  amount: number,
  evaluation: GrandArchiveEvaluationContext,
) {
  const object = evaluation.state.objects[cost.method.objectId];
  if (!object || object.zone !== "field" || object.incarnation !== cost.method.incarnation)
    return new Error("The effect's counter payment object is no longer available");
  const counter = grandArchiveCounterKey(cost.method.counter);
  if (grandArchiveObjectCounterCount(object, cost.method.counter) < amount)
    return new Error("Not enough counters to pay the reserve cost");
  if (paymentMethodIsForbidden(evaluation, object.id, "remove-counter", counter))
    return new Error("Counter removal is forbidden as a cost payment method");
  return { object, counter };
}

/** Combine only payments that cannot supply resources to each other in a different order. */
function minimumReserve(
  cost: GrandArchivePayableCost,
  evaluation: GrandArchiveEvaluationContext,
): number | undefined {
  switch (cost.kind) {
    case "pay-reserve":
      return typeof cost.amount === "number" ? cost.amount : undefined;
    case "all":
    case "one-of": {
      let total = cost.kind === "all" ? 0 : Infinity;
      for (const child of cost.costs) {
        const amount = minimumReserve(child, evaluation);
        if (amount === undefined) return undefined;
        total = cost.kind === "all" ? total + amount : Math.min(total, amount);
      }
      return total;
    }
    case "optional":
      return minimumReserve(cost.cost, evaluation) === undefined ? undefined : 0;
    case "select-and-move":
      // Paying reserve can rest a reservable object, but cannot supply a
      // missing regalia to return to the material deck (Spirit's Blessing).
      if (
        cost.from === "field" &&
        cost.to === "material-deck" &&
        cost.player === "controller" &&
        !cost.host &&
        !cost.random &&
        cost.filter?.kind === "supertype" &&
        cost.count.kind === "exactly" &&
        typeof cost.count.amount === "number"
      )
        return eligibleCostObjects(cost, evaluation).length < cost.count.amount ? Infinity : 0;
      return undefined;
    default:
      return undefined;
  }
}

/** A missing declaration is not evidence that every legal payment fails. */
export function grandArchiveFixedCostIsImpossible(
  cost: GrandArchivePayableCost,
  evaluation: GrandArchiveEvaluationContext,
): boolean {
  switch (cost.kind) {
    case "pay-reserve-with-counters": {
      const amount = evaluateGrandArchiveAmount(cost.cost.amount, evaluation);
      return amount > 0 && counterPaymentSource(cost, amount, evaluation) instanceof Error;
    }
    case "one-of":
      return cost.costs.every((part) => grandArchiveFixedCostIsImpossible(part, evaluation));
    case "all": {
      const required = minimumReserve(cost, evaluation);
      if (required !== undefined) {
        const { program, state, controllerId, sourceId } = evaluation;
        return (
          required >
          listGrandArchiveReservePaymentSources(program, state, controllerId, sourceId).length
        );
      }
      // A required sacrifice cannot supply counters to the payment source,
      // and paying those counters does not put a new ally on the field. A
      // different cost combination may create a resource for a later step.
      return (
        cost.costs.every(
          (part) =>
            part.kind === "pay-reserve-with-counters" || part.kind === "select-and-sacrifice",
        ) && cost.costs.some((part) => grandArchiveFixedCostIsImpossible(part, evaluation))
      );
    }
    case "pay-reserve":
    case "select-and-sacrifice":
    case "select-and-move":
      return grandArchiveFixedPayment(cost, evaluation, new Map(), 0) === null;
    default:
      return false;
  }
}

export type GrandArchiveFixedPayment = Pick<
  Extract<GrandArchiveCommand, { move: "activate-card" | "materialize" }>,
  | "reservePayment"
  | "costSelections"
  | "floatingMemoryCardIds"
  | "activeMemoryObjectIds"
  | "costOptionIndex"
  | "paymentContributions"
>;

/**
 * For a fixed cost, return a concrete payment, null for a proven shortfall, or
 * undefined for a cost needing more declarations. No random results are sampled.
 * Prefer objects without a memory keyword for an additional cost.
 */
export function grandArchiveFixedPayment(
  cost: GrandArchiveAbilityCost | undefined,
  evaluation: GrandArchiveEvaluationContext,
  memorySources: ReadonlyMap<GrandArchiveObjectId, "graveyard" | "field">,
  requiredDeclared: number,
): GrandArchiveFixedPayment | null | undefined {
  if (memorySources.size < requiredDeclared) return null;
  const pay = (payment: GrandArchiveFixedPayment, used: readonly GrandArchiveObjectId[] = []) => {
    if (requiredDeclared === 0) return payment;
    const { program, state } = evaluation;
    const ids = [...memorySources.keys()].filter(
      (id) => !used.includes(id) && state.objects[id]?.zone === memorySources.get(id),
    );
    const floating = ids
      .filter((id) => state.objects[id]?.zone === "graveyard")
      .slice(0, requiredDeclared);
    const needed = requiredDeclared - floating.length;
    let active = ids.filter((id) => state.objects[id]?.zone === "field");
    if (needed === 0) return { ...payment, floatingMemoryCardIds: floating };
    // A Link Shield and its host cannot be sacrificed together. Drop redundant
    // candidates only when the rest still admits a full simultaneous payment.
    if (grandArchiveMaximumSacrificeGroupSize(program, state, active) < needed) return null;
    for (let i = active.length - 1; i >= 0 && active.length > needed; i--) {
      const remaining = active.filter((_, index) => index !== i);
      if (grandArchiveMaximumSacrificeGroupSize(program, state, remaining) >= needed)
        active = remaining;
    }
    return {
      ...payment,
      activeMemoryObjectIds: active,
      ...(floating.length ? { floatingMemoryCardIds: floating } : {}),
    };
  };
  if (!cost) return pay({});
  if (cost.kind === "pay-reserve") {
    const { program, state, controllerId, sourceId } = evaluation;
    const count = evaluateGrandArchiveAmount(cost.amount, evaluation);
    const reservePayment = listGrandArchiveReservePaymentSources(
      program,
      state,
      controllerId,
      sourceId,
    )
      .slice()
      .sort(
        (a, b) =>
          Number(memorySources.has(grandArchiveReservePaymentSourceId(a))) -
          Number(memorySources.has(grandArchiveReservePaymentSourceId(b))),
      )
      .slice(0, count);
    return reservePayment.length === count
      ? pay({ reservePayment }, reservePayment.map(grandArchiveReservePaymentSourceId))
      : null;
  }
  if (
    (cost.kind !== "select-and-sacrifice" && cost.kind !== "select-and-move") ||
    cost.count.kind !== "exactly"
  )
    return undefined;
  const { minimum } = selectionBounds(cost.count, evaluation);
  if (minimum === 0) return pay({ costSelections: [[]] });
  // An earlier payment can change memory and banishment. A snapshot of
  // either zone is insufficient to prove that a later selection is impossible.
  if (
    cost.kind === "select-and-move" &&
    (cost.aggregateConstraint ||
      cost.random ||
      cost.distinctBy ||
      cost.from === "banishment" ||
      cost.from === "memory")
  )
    return undefined;
  const eligible = eligibleCostObjects(cost, evaluation);
  if (cost.kind === "select-and-sacrifice") {
    const ids = eligible.map((object) => object.id);
    ids.sort((a, b) => Number(memorySources.has(a)) - Number(memorySources.has(b)));
    if (grandArchiveMaximumSacrificeGroupSize(evaluation.program, evaluation.state, ids) < minimum)
      return null;
    if (minimum > 2) return undefined;
    if (minimum < 2) {
      for (const id of ids) {
        const option = pay({ costSelections: [[id]] }, [id]);
        if (option) return option;
      }
      return null;
    }
    for (const [i, id] of ids.entries()) {
      for (const other of ids.slice(i + 1)) {
        const pair = [id, other];
        if (
          grandArchiveMaximumSacrificeGroupSize(evaluation.program, evaluation.state, pair) === 2
        ) {
          const option = pay({ costSelections: [pair] }, pair);
          if (option) return option;
        }
      }
    }
    return null;
  }
  const groups = new Map<string, GrandArchiveObjectId[]>();
  for (const object of eligible) {
    const key = cost.singleZoneOwner ? object.ownerId : "all";
    const group = groups.get(key) ?? [];
    group.push(object.id);
    groups.set(key, group);
  }
  for (const ids of groups.values()) {
    if (ids.length < minimum) continue;
    // Prefer cards without a memory keyword without changing the order of the declaration.
    const preferred = new Set(
      [...ids]
        .sort((a, b) => Number(memorySources.has(a)) - Number(memorySources.has(b)))
        .slice(0, minimum),
    );
    const chosen = ids.filter((id) => preferred.has(id));
    const result = pay({ costSelections: [chosen] }, chosen);
    if (result) return result;
  }
  return null;
}

function selectCostObjects(
  cost: SelectionCost,
  evaluation: GrandArchiveEvaluationContext,
  cursor: CostCursor,
): readonly GrandArchiveObjectId[] {
  const eligible = eligibleCostObjects(cost, evaluation);
  const bounds = selectionBounds(cost.count, evaluation);
  if (cursor.preview) {
    if (cost.kind === "select-and-move" && cost.random)
      throw new GrandArchiveUnsupportedRuleError("Random payment outcomes cannot be previewed");
    if (eligible.some((object) => !cursor.preview!.visibleObjectIds.has(object.id)))
      throw new GrandArchiveUnsupportedRuleError("Cost candidates include private identities");
    const all = cost.count.kind === "all";
    cursor.preview.step({
      id: `payment:selection:${cursor.selectionIndex}`,
      kind: "cost-selection",
      selectionIndex: cursor.selectionIndex,
      cost,
      candidateIds: eligible.map((object) => object.id),
      minimum: all ? eligible.length : bounds.minimum,
      ...(all || Number.isFinite(bounds.maximum)
        ? { maximum: all ? eligible.length : bounds.maximum }
        : {}),
      allowRepeated: cost.kind === "select-and-remove-counters",
      ...(cost.kind === "select-and-remove-counters"
        ? {
            counterAmounts: eligible.map((object) => ({
              objectId: object.id,
              maximum: grandArchiveObjectCounterCount(object, cost.counter),
            })),
          }
        : {}),
      status: cursor.costSelections[cursor.selectionIndex] === undefined ? "missing" : "complete",
    });
  }

  const declaration =
    cost.kind === "select-and-move" && cost.random
      ? (() => {
          if (!Number.isFinite(bounds.maximum) || bounds.minimum !== bounds.maximum) {
            throw new GrandArchiveUnsupportedRuleError("variable-size random cost selection");
          }
          const shuffled = shuffleGrandArchiveObjects(
            eligible.map((object) => object.id),
            cursor.random,
          );
          cursor.random = shuffled.random;
          appendPaymentEvents(cursor, [
            {
              type: "random-state-changed",
              random: shuffled.random,
              cause: { kind: "rule", rule: "random-cost-selection" },
            },
          ]);
          return shuffled.value.slice(0, bounds.maximum);
        })()
      : (cursor.costSelections[cursor.selectionIndex++] ?? []);
  if (isGrandArchiveMemoryCostSelection(declaration))
    throw new Error("Only a memory cost accepts a memory payment declaration");
  let selected: readonly GrandArchiveObjectId[];
  if (isGrandArchiveCounterCostSelection(declaration)) {
    if (cost.kind !== "select-and-remove-counters")
      throw new Error("Only a counter-removal cost accepts a counter allocation");
    const used = new Set<GrandArchiveObjectId>();
    let total = 0;
    for (const { objectId, amount } of declaration.allocations) {
      if (!Number.isSafeInteger(amount) || amount <= 0 || used.has(objectId))
        throw new Error(
          "Counter allocations require distinct objects and positive safe integer amounts",
        );
      used.add(objectId);
      const object = eligible.find((object) => object.id === objectId);
      if (!object || grandArchiveObjectCounterCount(object, cost.counter) < amount)
        throw new Error("Counter allocation exceeds an eligible object's available counters");
      total += amount;
      if (!Number.isSafeInteger(total))
        throw new Error("Counter allocation total is not a safe integer");
    }
    if (total < bounds.minimum || total > bounds.maximum || (cost.singleObject && used.size > 1))
      throw new Error("Counter allocation does not satisfy the cost bounds");
    selected = declaration.allocations.flatMap(({ objectId, amount }) =>
      Array.from({ length: amount }, () => objectId),
    );
  } else selected = declaration;
  if (cost.kind !== "select-and-remove-counters" && new Set(selected).size !== selected.length) {
    throw new Error("A cost selection cannot contain the same object twice");
  }
  if (selected.length < bounds.minimum || selected.length > bounds.maximum) {
    throw new Error(`Cost ${cost.kind} has an illegal selection count`);
  }
  if (cost.count.kind === "all" && selected.length !== eligible.length) {
    throw new Error(`Cost ${cost.kind} requires every eligible object`);
  }
  if (selected.some((id) => !eligible.some((object) => object.id === id))) {
    throw new Error(`Cost ${cost.kind} contains an ineligible object`);
  }
  if (cost.kind === "select-and-remove-counters") {
    if (cost.singleObject && new Set(selected).size > 1) {
      throw new Error("Counter payment must use a single object");
    }
    const selectedCounts = new Map<GrandArchiveObjectId, number>();
    for (const id of selected) selectedCounts.set(id, (selectedCounts.get(id) ?? 0) + 1);
    for (const [id, amount] of selectedCounts) {
      const object = evaluation.state.objects[id];
      if (!object || grandArchiveObjectCounterCount(object, cost.counter) < amount) {
        throw new Error("Not enough counters on a selected cost object");
      }
    }
  }
  if (cost.kind === "select-and-move" && cost.aggregateConstraint) {
    // Eligibility was checked against the objects above.
    const objects = selected.map((id) => evaluation.state.objects[id]!);
    if (!grandArchiveSelectionMeetsAggregate(objects, cost.aggregateConstraint, evaluation)) {
      throw new Error("Cost selection fails its aggregate constraint");
    }
  }
  if (cost.kind === "select-and-move" && cost.singleZoneOwner) {
    const owners = new Set(selected.map((id) => evaluation.state.objects[id]?.ownerId));
    if (owners.size > 1) throw new Error("Cost selection must use one zone owner");
  }
  if (cost.kind === "select-and-move" && cost.distinctBy) {
    const seen = new Set<string>();
    for (const id of selected) {
      const values = characteristicValues(id, cost.distinctBy, evaluation);
      const key = [...values].sort().join("\u0000");
      if (seen.has(key)) throw new Error(`Cost selection must have distinct ${cost.distinctBy}`);
      seen.add(key);
    }
  }
  return selected;
}

function kindlePaymentEvents(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
  sourceId: GrandArchiveObjectId,
  selectedIds: readonly GrandArchiveObjectId[],
  maximum: number,
  reserveAmount: number,
): readonly GrandArchiveProposedEvent[] {
  if (!Number.isSafeInteger(maximum) || maximum < 0) {
    throw new Error("Kindle requires a non-negative integer allowance");
  }
  if (new Set(selectedIds).size !== selectedIds.length) {
    throw new Error("A Kindle payment card cannot be banished more than once");
  }
  if (selectedIds.length > maximum) {
    throw new Error(`Kindle permits at most ${maximum} graveyard cards`);
  }
  if (selectedIds.length > reserveAmount) {
    throw new Error("Kindle cannot pay more than the activation's reserve cost");
  }
  return selectedIds.map((objectId): GrandArchiveProposedEvent => {
    const object = state.objects[objectId];
    if (
      !object ||
      object.id === sourceId ||
      object.ownerId !== playerId ||
      object.zone !== "graveyard"
    ) {
      throw new Error("Kindle payment cards must be other cards in the activator's graveyard");
    }
    if (
      !grandArchiveObjectCurrentCharacteristics(program, state, object).elements.includes("FIRE")
    ) {
      throw new Error("Kindle payment cards must have the fire element");
    }
    return {
      type: "object-moved",
      objectId,
      from: "graveyard",
      to: "banishment",
      actorId: playerId,
      cause: { kind: "rule", rule: "pay-reserve-cost-with-kindle" },
    };
  });
}

function normalizedBrewCharacteristic(value: string): string {
  return value.trim().toLocaleLowerCase("en-US");
}

function brewIngredientMatchesRequirement(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  objectId: GrandArchiveObjectId,
  requirement: BrewKeyword["requirements"][number],
): boolean {
  const object = state.objects[objectId];
  if (!object) return false;
  const characteristics = grandArchiveObjectCurrentCharacteristics(program, state, object);
  const expected = normalizedBrewCharacteristic(requirement.value);
  return requirement.kind === "name"
    ? characteristics.names.some((name) => normalizedBrewCharacteristic(name) === expected)
    : characteristics.subtypes.some(
        (subtype) => normalizedBrewCharacteristic(subtype) === expected,
      );
}

function brewRequirementsCanAssign(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  ingredientIds: readonly GrandArchiveObjectId[],
  slots: readonly BrewKeyword["requirements"][number][],
  slotIndex = 0,
  used = new Set<GrandArchiveObjectId>(),
): boolean {
  if (slotIndex === slots.length) return used.size === ingredientIds.length;
  const slot = slots[slotIndex]!;
  for (const ingredientId of ingredientIds) {
    if (
      used.has(ingredientId) ||
      !brewIngredientMatchesRequirement(program, state, ingredientId, slot)
    ) {
      continue;
    }
    used.add(ingredientId);
    if (brewRequirementsCanAssign(program, state, ingredientIds, slots, slotIndex + 1, used)) {
      return true;
    }
    used.delete(ingredientId);
  }
  return false;
}

function brewPaymentEvents(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
  keyword: BrewKeyword,
  ingredientIds: readonly GrandArchiveObjectId[],
  evaluation: GrandArchiveEvaluationContext,
): readonly GrandArchiveProposedEvent[] {
  if (new Set(ingredientIds).size !== ingredientIds.length) {
    throw new Error("A Brew ingredient cannot be sacrificed more than once");
  }
  const slots = keyword.requirements.flatMap((requirement) => {
    const count = evaluateGrandArchiveAmount(requirement.count, evaluation);
    if (!Number.isInteger(count) || count < 0) {
      throw new Error("A Brew ingredient count must be a non-negative integer");
    }
    return Array.from({ length: count }, () => requirement);
  });
  if (ingredientIds.length !== slots.length) {
    throw new Error(`Brew requires exactly ${slots.length} ingredients`);
  }
  const ingredients = ingredientIds.map((objectId) => {
    const object = state.objects[objectId];
    if (!object || object.controllerId !== playerId || object.zone !== "field") {
      throw new Error("Brew ingredients must be controlled objects on the field");
    }
    if (grandArchiveObjectHasActiveKeyword(program, state, object, "immortality")) {
      throw new Error("An object with Immortality cannot be sacrificed to Brew");
    }
    return object;
  });
  const ingredientNames = ingredients.map((object) =>
    normalizedBrewCharacteristic(
      grandArchiveObjectCurrentCharacteristics(program, state, object).names[0]!,
    ),
  );
  if (
    keyword.nameConstraint === "same" &&
    ingredientNames.some((name) => name !== ingredientNames[0])
  ) {
    throw new Error("This Brew cost requires ingredients with the same name");
  }
  if (
    keyword.nameConstraint === "different" &&
    new Set(ingredientNames).size !== ingredientNames.length
  ) {
    throw new Error("This Brew cost requires ingredients with different names");
  }
  if (!brewRequirementsCanAssign(program, state, ingredientIds, slots)) {
    throw new Error("The selected objects do not satisfy the Brew ingredient list");
  }
  return ingredients.map((object) => {
    const characteristics = grandArchiveObjectCurrentCharacteristics(program, state, object);
    return {
      type: "object-moved" as const,
      objectId: object.id,
      from: "field" as const,
      to:
        characteristics.supertypes.includes("REGALIA") || characteristics.types.includes("CHAMPION")
          ? ("banishment" as const)
          : ("graveyard" as const),
      actorId: playerId,
      cause: { kind: "rule" as const, rule: "pay-brew-alternative-cost" },
    };
  });
}

function pay(
  cost: GrandArchivePayableCost,
  command: PaymentCommand,
  evaluation: GrandArchiveEvaluationContext,
  cursor: CostCursor,
  payerId: GrandArchivePlayerId,
  path: readonly number[] = [],
): void {
  if (cursor.uncommittedRandomMemory)
    throw new GrandArchiveUnsupportedRuleError(
      "Costs after random memory payment require a committed payment continuation",
    );
  evaluation = {
    ...evaluation,
    state: cursor.previewState,
    bindings: { ...evaluation.bindings, ...cursor.bindings },
  };
  switch (cost.kind) {
    case "pay-reserve-with-counters": {
      const amount = evaluateGrandArchiveAmount(cost.cost.amount, evaluation);
      if (!Number.isSafeInteger(amount) || amount < 0)
        throw new Error("Reserve payment requires a non-negative integer amount");
      if (amount > 0) {
        const source = counterPaymentSource(cost, amount, evaluation);
        if (source instanceof Error) throw source;
        const { object, counter } = source;
        appendPaymentEvents(cursor, [
          {
            type: "counter-changed",
            objectId: object.id,
            counter,
            delta: -amount,
            actorId: payerId,
            cause: { kind: "rule", rule: "pay-reserve-with-counters" },
          },
        ]);
        cursor.paidUnits += amount;
      }
      if (cost.cost.bindResultAs) cursor.bindings[cost.cost.bindResultAs] = amount;
      return;
    }
    case "pay-reserve-with-kindle": {
      if (!evaluation.sourceId) throw new Error("Kindle requires an activating card");
      const amount = evaluateGrandArchiveAmount(cost.cost.amount, evaluation);
      if (!Number.isSafeInteger(amount) || amount < 0)
        throw new Error("Reserve payment requires a non-negative integer amount");
      if (!Number.isSafeInteger(cost.maximum) || cost.maximum < 0)
        throw new Error("Kindle requires a non-negative integer allowance");
      cursor.preview?.step({
        id: "payment:kindle",
        kind: "kindle-payment",
        minimum: 0,
        maximum: Math.min(cost.maximum, amount),
        candidateIds: Object.values(evaluation.state.objects)
          .filter(
            (object) =>
              object.id !== evaluation.sourceId &&
              object.ownerId === payerId &&
              object.zone === "graveyard" &&
              (!cursor.preview || cursor.preview.visibleObjectIds.has(object.id)) &&
              grandArchiveObjectCurrentCharacteristics(
                evaluation.program,
                evaluation.state,
                object,
              ).elements.includes("FIRE"),
          )
          .map((object) => object.id),
        status: cost.selectedIds === undefined ? "missing" : "complete",
      });
      const events = kindlePaymentEvents(
        evaluation.program,
        evaluation.state,
        payerId,
        evaluation.sourceId,
        cost.selectedIds ?? [],
        cost.maximum,
        amount,
      );
      appendPaymentEvents(cursor, events);
      cursor.paidUnits += events.length;
      pay(
        { ...cost.cost, amount: amount - events.length },
        command,
        evaluation,
        cursor,
        payerId,
        path,
      );
      if (cost.cost.bindResultAs) cursor.bindings[cost.cost.bindResultAs] = amount;
      return;
    }
    case "brew": {
      if (!cost.keywords.length) throw new Error("No active Brew cost is available");
      if (cursor.preview) {
        const counts = cost.keywords.map((keyword) =>
          keyword.requirements.reduce((total, requirement) => {
            const count = evaluateGrandArchiveAmount(requirement.count, evaluation);
            if (!Number.isSafeInteger(count) || count < 0)
              throw new Error("A Brew ingredient count must be a non-negative integer");
            return total + count;
          }, 0),
        );
        cursor.preview?.step({
          id: "payment:brew",
          kind: "brew-payment",
          candidateIds: Object.values(evaluation.state.objects)
            .filter(
              (object) =>
                object.zone === "field" &&
                object.controllerId === payerId &&
                (!cursor.preview || cursor.preview.visibleObjectIds.has(object.id)) &&
                !grandArchiveObjectHasActiveKeyword(
                  evaluation.program,
                  evaluation.state,
                  object,
                  "immortality",
                ) &&
                cost.keywords.some((keyword) =>
                  keyword.requirements.some((requirement) =>
                    brewIngredientMatchesRequirement(
                      evaluation.program,
                      evaluation.state,
                      object.id,
                      requirement,
                    ),
                  ),
                ),
            )
            .map((object) => object.id),
          minimum: Math.min(...counts),
          maximum: Math.max(...counts),
          status: cost.ingredientIds === undefined ? "missing" : "complete",
        });
      }
      let failure: Error | undefined;
      for (const keyword of cost.keywords) {
        let events: readonly GrandArchiveProposedEvent[];
        try {
          events = brewPaymentEvents(
            evaluation.program,
            evaluation.state,
            payerId,
            keyword,
            cost.ingredientIds ?? [],
            evaluation,
          );
        } catch (error) {
          if (error instanceof GrandArchiveUnsupportedRuleError) throw error;
          if (error instanceof Error && error.constructor === Error) {
            failure = error;
            continue;
          }
          throw error;
        }
        appendPaymentEvents(cursor, events);
        cursor.paidUnits += events.length;
        return;
      }
      throw failure ?? new Error("The declared Brew cost cannot be paid");
    }
    case "all": {
      const key = costPathKey(path);
      const declaration = cursor.costPaymentOrders.get(key);
      if (cursor.preview && cost.costs.length > 1)
        cursor.preview.step({
          id: `payment:order:${key}`,
          kind: "cost-order",
          path,
          costs: cost.costs,
          status: declaration === undefined ? "missing" : "complete",
        });
      const order = declaration?.order ?? cost.costs.map((_, index) => index);
      if (declaration) {
        assertExactCostPermutation(order, cost.costs.length);
        cursor.usedCostPaymentOrders.add(key);
      }
      for (const index of order) {
        pay(cost.costs[index]!, command, evaluation, cursor, payerId, [...path, index]);
      }
      return;
    }
    case "one-of": {
      cursor.preview?.step({
        id: "payment:option",
        kind: "cost-option",
        costs: cost.costs,
        status: command.costOptionIndex === undefined ? "missing" : "complete",
      });
      const index = command.costOptionIndex ?? 0;
      const selected = cost.costs[index];
      if (!selected) throw new Error("Selected cost option does not exist");
      pay(selected, command, evaluation, cursor, payerId, [...path, index]);
      return;
    }
    case "optional":
      cursor.preview?.step({
        id: "payment:optional",
        kind: "optional-cost",
        cost: cost.cost,
        status: command.payOptionalCost === undefined ? "missing" : "complete",
      });
      cursor.bindings[cost.bindPaidAs] = command.payOptionalCost === true;
      if (command.payOptionalCost) {
        pay(cost.cost, command, evaluation, cursor, payerId, [...path, 0]);
      }
      return;
    case "pay-reserve": {
      const amount = evaluateGrandArchiveAmount(cost.amount, evaluation);
      if (cursor.preview && amount > 0)
        cursor.preview.step({
          id: `payment:reserve:${cursor.reservePaymentIndex}`,
          kind: "reserve-payment",
          startIndex: cursor.reservePaymentIndex,
          amount,
          candidates: listGrandArchiveReservePaymentSources(
            evaluation.program,
            evaluation.state,
            payerId,
            evaluation.sourceId,
          ),
          status:
            cursor.reservePayment.length < cursor.reservePaymentIndex + amount
              ? "missing"
              : "complete",
        });
      const result = payGrandArchiveReserveCost(
        evaluation.program,
        evaluation.state,
        payerId,
        cursor.reservePayment,
        amount,
        cursor.reservePaymentIndex,
        evaluation.sourceId,
        "move" in command && command.move === "activate-card" ? command.cardId : undefined,
      );
      cursor.reservePaymentIndex = result.nextIndex;
      appendPaymentEvents(cursor, result.events);
      cursor.paidUnits += amount;
      if (cost.bindResultAs) cursor.bindings[cost.bindResultAs] = amount;
      return;
    }
    case "pay-memory": {
      const amount = evaluateGrandArchiveAmount(cost.amount, evaluation);
      if (!Number.isSafeInteger(amount) || amount < 0)
        throw new Error("Memory cost requires a non-negative safe integer");
      const source = evaluation.sourceId
        ? evaluation.state.objects[evaluation.sourceId]
        : undefined;
      const requirements = source
        ? collectGrandArchiveActionRules({
            action: "pay-cost",
            activationKind:
              "move" in command &&
              (command.move === "activate-card" || command.move === "materialize")
                ? "card"
                : "ability",
            playerId: payerId,
            candidateId: source.id,
            fromZone: source.zone,
            evaluation,
          }).filter((rule) => rule.effect.mode === "require" && rule.effect.costKind === "memory")
        : [];
      const declaration = cursor.costSelections[cursor.selectionIndex];
      if (
        cursor.preview &&
        (amount > 0 || (declaration && isGrandArchiveMemoryCostSelection(declaration)))
      ) {
        const sources = eligibleMemorySources(
          evaluation.program,
          evaluation.state,
          payerId,
          requirements,
        );
        const eligible = declaredMemoryObjects(sources);
        if (eligible.some((id) => !cursor.preview!.visibleObjectIds.has(id)))
          throw new GrandArchiveUnsupportedRuleError(
            "Choosing memory sources requires a private selection context",
          );
        cursor.preview.step({
          id: `payment:memory-selection:${cursor.selectionIndex}`,
          kind: "memory-cost",
          ...(sources.activeMemoryObjectIds.length
            ? { activeCandidateIds: sources.activeMemoryObjectIds }
            : {}),
          selectionIndex: cursor.selectionIndex,
          amount,
          candidateIds: eligible,
          minimum: 0,
          maximum: Math.min(amount, eligible.length),
          status:
            declaration && isGrandArchiveMemoryCostSelection(declaration) ? "complete" : "missing",
        });
      }
      const selected =
        declaration && isGrandArchiveMemoryCostSelection(declaration) ? declaration : undefined;
      if (selected) cursor.selectionIndex++;
      const declared = declaredMemoryObjects(selected ?? {});
      const events = declaredMemoryPaymentEvents(
        evaluation.program,
        evaluation.state,
        payerId,
        amount,
        selected ?? {},
        requirements,
      );
      const remaining = amount - declared.length;
      assertMemoryMethod(
        requirements,
        amount,
        selected?.activeMemoryObjectIds?.length ?? 0,
        remaining,
      );
      appendPaymentEvents(cursor, events);
      const memory = cursor.previewState.zones[payerId].memory;
      if (memory.length < remaining) throw new Error("Not enough cards in memory to pay cost");
      if (cursor.preview && remaining > 0) {
        if (
          !cursor.preview.allowTerminalRandomMemory ||
          requirements.some((rule) => rule.effect.paymentSourceFilter)
        )
          throw new GrandArchiveUnsupportedRuleError(
            "This random memory payment requires a committed payment continuation",
          );
        cursor.uncommittedRandomMemory = true;
        cursor.preview.randomMemory();
        return;
      }
      const shuffled =
        remaining > 0
          ? shuffleGrandArchiveObjects(memory, cursor.random)
          : { value: memory, random: cursor.random };
      cursor.random = shuffled.random;
      if (remaining > 0)
        appendPaymentEvents(cursor, [
          {
            type: "random-state-changed",
            random: shuffled.random,
            cause: { kind: "rule", rule: "random-ability-memory-payment" },
          },
        ]);
      const paid = shuffled.value.slice(0, remaining);
      for (const rule of requirements) {
        const filter = rule.effect.paymentSourceFilter;
        if (
          filter &&
          paid.some(
            (id) =>
              !matchesGrandArchiveCardFilter(cursor.previewState.objects[id]!, filter, {
                ...rule.evaluation,
                state: cursor.previewState,
                candidateId: id,
              }),
          )
        )
          throw new Error("Memory payment source does not satisfy its required filter");
      }
      appendPaymentEvents(
        cursor,
        paid.map((objectId) => ({
          type: "object-moved" as const,
          objectId,
          from: "memory" as const,
          to: "banishment" as const,
          actorId: payerId,
          cause: { kind: "rule" as const, rule: "pay-ability-memory-cost" },
        })),
      );
      cursor.paidUnits += amount;
      if (cost.bindResultAs) cursor.bindings[cost.bindResultAs] = [...declared, ...paid];
      return;
    }
    case "rest":
    case "wake": {
      const value = cost.kind === "rest";
      const objects = resolveGrandArchiveSubjectObjects(cost.subject, evaluation);
      if (
        objects.length === 0 ||
        objects.some(
          (object) =>
            object.zone !== "field" ||
            object.states.has("rested") === value ||
            (cost.kind === "rest" && paymentMethodIsForbidden(evaluation, object.id, "rest")) ||
            (cost.kind === "wake" &&
              grandArchiveActionIsForbidden({
                action: "wake",
                activationKind: "ability",
                playerId: evaluation.controllerId,
                candidateId: object.id,
                fromZone: object.zone,
                evaluation: { ...evaluation, candidateId: object.id },
              })),
        )
      ) {
        throw new Error(`Cannot pay ${cost.kind} cost`);
      }
      appendPaymentEvents(
        cursor,
        objects.map((object) => ({
          type: "object-state-changed" as const,
          objectId: object.id,
          state: "rested" as const,
          value,
          actorId: evaluation.controllerId,
          cause: { kind: "rule" as const, rule: `pay-${cost.kind}-cost` },
        })),
      );
      cursor.paidUnits += objects.length;
      return;
    }
    case "sacrifice": {
      const objects = resolveGrandArchiveSubjectObjects(cost.subject, evaluation);
      assertGrandArchiveSacrificeGroup(
        evaluation.program,
        evaluation.state,
        objects.map((object) => object.id),
      );
      if (
        objects.length === 0 ||
        objects.some(
          (object) =>
            object.zone !== "field" ||
            grandArchiveObjectHasActiveKeyword(
              evaluation.program,
              evaluation.state,
              object,
              "immortality",
            ),
        )
      ) {
        throw new Error("Cannot pay sacrifice cost");
      }
      appendPaymentEvents(
        cursor,
        objects.map((object) => ({
          type: "object-moved" as const,
          objectId: object.id,
          from: "field" as const,
          to: "graveyard" as const,
          actorId: evaluation.controllerId,
          cause: { kind: "rule" as const, rule: "pay-sacrifice-cost" },
        })),
      );
      cursor.paidUnits += objects.length;
      return;
    }
    case "banish-self":
    case "discard-self": {
      const source = evaluation.sourceId
        ? evaluation.state.objects[evaluation.sourceId]
        : undefined;
      if (!source) throw new Error("Cost source does not exist");
      appendPaymentEvents(cursor, [
        {
          type: "object-moved",
          objectId: source.id,
          from: source.zone,
          to: cost.kind === "banish-self" ? "banishment" : "graveyard",
          actorId: evaluation.controllerId,
          cause: { kind: "rule", rule: `pay-${cost.kind}-cost` },
        },
      ]);
      cursor.paidUnits += 1;
      return;
    }
    case "move-self": {
      const source = evaluation.sourceId
        ? evaluation.state.objects[evaluation.sourceId]
        : undefined;
      if (!source || source.zone !== cost.from)
        throw new Error("Cost source is not in the required zone");
      appendPaymentEvents(cursor, [
        {
          type: "object-moved",
          objectId: source.id,
          from: cost.from,
          to: cost.to,
          actorId: evaluation.controllerId,
          cause: { kind: "rule", rule: "pay-move-self-cost" },
        },
      ]);
      cursor.paidUnits += 1;
      return;
    }
    case "add-counter":
    case "remove-counter": {
      const amount = evaluateGrandArchiveAmount(cost.amount, evaluation);
      if (!Number.isSafeInteger(amount) || amount < 0)
        throw new Error("Counter payment requires a non-negative safe integer");
      const counter = grandArchiveCounterKey(cost.counter);
      if (cost.subject.kind === "mastery") {
        const subject = cost.subject;
        const players = resolveGrandArchivePlayers(subject.player, evaluation);
        if (players.length === 0) throw new Error("Counter cost requires a mastery");
        for (const playerId of players) {
          if (!grandArchivePlayerMastery(evaluation.state, playerId, subject.name))
            throw new Error("Counter cost requires a mastery");
          if (
            cost.kind === "remove-counter" &&
            grandArchiveMasteryCounterCount(
              evaluation.state,
              playerId,
              subject.name,
              cost.counter,
            ) < amount
          )
            throw new Error("Not enough counters to pay cost");
        }
        appendPaymentEvents(
          cursor,
          players.map((playerId) => ({
            type: "mastery-counter-changed" as const,
            playerId,
            mastery: subject.name,
            counter,
            delta: cost.kind === "add-counter" ? amount : -amount,
            actorId: evaluation.controllerId,
            cause: { kind: "rule" as const, rule: `pay-${cost.kind}-cost` },
          })),
        );
        cursor.paidUnits += amount * players.length;
        return;
      }
      const objects = resolveGrandArchiveSubjectObjects(cost.subject, evaluation);
      if (!objects.length) throw new Error("Counter payment requires a current object");
      if (!amount) return;
      for (const object of objects) {
        const available = grandArchiveObjectCounterCount(object, cost.counter);
        if (cost.kind === "remove-counter") {
          if (available < amount) throw new Error("Not enough counters to pay cost");
          if (paymentMethodIsForbidden(evaluation, object.id, "remove-counter", counter)) {
            throw new Error("Counter removal is forbidden as a cost payment method");
          }
        }
        appendPaymentEvents(cursor, [
          {
            type: "counter-changed",
            objectId: object.id,
            counter,
            delta: cost.kind === "add-counter" ? amount : -amount,
            actorId: evaluation.controllerId,
            cause: { kind: "rule", rule: `pay-${cost.kind}-cost` },
          },
        ]);
        cursor.paidUnits += amount;
      }
      return;
    }
    case "recover": {
      const amount = evaluateGrandArchiveAmount(cost.amount, evaluation);
      if (!Number.isSafeInteger(amount) || amount <= 0) {
        throw new Error("Recover costs must have a positive integer amount");
      }
      if (
        grandArchivePlayerActionIsForbidden({
          action: "recover",
          playerId: evaluation.controllerId,
          evaluation,
        })
      ) {
        throw new Error("Player is forbidden from recovering to pay this cost");
      }
      const champions = resolveGrandArchiveSubjectObjects(
        { kind: "champion", player: "controller" },
        evaluation,
      );
      if (champions.length === 0 || champions.some((champion) => champion.damage < amount)) {
        throw new Error("Not enough champion damage to pay recover cost");
      }
      appendPaymentEvents(
        cursor,
        champions.map((champion) => ({
          type: "damage-removed" as const,
          objectId: champion.id,
          amount,
          actorId: evaluation.controllerId,
          cause: { kind: "rule" as const, rule: "pay-recover-cost" },
        })),
      );
      cursor.paidUnits += champions.length;
      return;
    }
    case "take-damage": {
      const amount = evaluateGrandArchiveAmount(cost.amount, evaluation);
      const objects = resolveGrandArchiveSubjectObjects(cost.subject, evaluation);
      if (objects.length === 0) throw new Error("Damage cost requires an affected object");
      appendPaymentEvents(
        cursor,
        objects.map((object) => ({
          type: "damage-marked" as const,
          objectId: object.id,
          amount,
          preventable: false as const,
          actorId: evaluation.controllerId,
          cause: { kind: "rule" as const, rule: "pay-take-damage-cost" },
        })),
      );
      cursor.paidUnits += objects.length;
      if (cost.bindResultAs)
        cursor.bindings[cost.bindResultAs] = objects.map((object) => object.id);
      return;
    }
    case "select-and-sacrifice":
    case "select-and-rest":
    case "select-and-move":
    case "select-and-remove-counters":
    case "select-and-reveal":
    case "reveal": {
      const selected = selectCostObjects(cost, evaluation, cursor);
      if (cost.kind === "select-and-sacrifice")
        assertGrandArchiveSacrificeGroup(evaluation.program, evaluation.state, selected);
      for (const objectId of selected) {
        switch (cost.kind) {
          case "select-and-sacrifice":
            appendPaymentEvents(cursor, [
              {
                type: "object-moved",
                objectId,
                from: "field",
                to: "graveyard",
                actorId: evaluation.controllerId,
                cause: { kind: "rule", rule: "pay-select-and-sacrifice-cost" },
              },
            ]);
            break;
          case "select-and-rest":
            appendPaymentEvents(cursor, [
              {
                type: "object-state-changed",
                objectId,
                state: "rested",
                value: true,
                actorId: evaluation.controllerId,
                cause: { kind: "rule", rule: "pay-select-and-rest-cost" },
              },
            ]);
            break;
          case "select-and-move":
            appendPaymentEvents(cursor, [
              {
                type: "object-moved",
                objectId,
                from: cost.from,
                to: cost.to,
                ...(cost.to === "graveyard" ? { discarded: true as const } : {}),
                ...(cost.to === "banishment" && evaluation.sourceId
                  ? { banishedBy: grandArchiveEffectSourceIdentity(evaluation) }
                  : {}),
                actorId: evaluation.controllerId,
                cause: { kind: "rule", rule: "pay-select-and-move-cost" },
              },
            ]);
            break;
          case "select-and-remove-counters": {
            const counter = grandArchiveCounterKey(cost.counter);
            appendPaymentEvents(cursor, [
              {
                type: "counter-changed",
                objectId,
                counter,
                delta: -1,
                actorId: evaluation.controllerId,
                cause: { kind: "rule", rule: "pay-select-and-remove-counter-cost" },
              },
            ]);
            break;
          }
          case "select-and-reveal":
          case "reveal":
            appendPaymentEvents(cursor, [
              {
                type: "card-revealed",
                objectId,
                playerId: evaluation.controllerId,
                actorId: evaluation.controllerId,
                cause: {
                  kind: "rule",
                  rule: cost.kind === "reveal" ? "pay-reveal-cost" : "pay-select-and-reveal-cost",
                },
              },
            ]);
            break;
          default:
            assertNever(cost);
        }
      }
      if (cost.bindResultAs) cursor.bindings[cost.bindResultAs] = selected;
      cursor.paidUnits += selected.length;
      return;
    }
    case "delevel-champion": {
      const champions = resolveGrandArchiveSubjectObjects(
        { kind: "champion", player: "controller" },
        evaluation,
      );
      if (champions.length !== 1) throw new Error("Delevel cost requires one champion");
      const champion = champions[0]!;
      const lineage = evaluation.state.zones[champion.ownerId]["inner-lineage"].filter(
        (objectId) => evaluation.state.objects[objectId]?.hostId === champion.id,
      );
      const cardId = lineage.at(-1);
      if (!cardId || (lineage.length === 1 && champion.baseLineageCardId))
        throw new Error("Champion cannot be deleveled below its base card");
      appendPaymentEvents(cursor, [
        {
          type: "champion-deleveled",
          championId: champion.id,
          cardId,
          actorId: evaluation.controllerId,
          cause: { kind: "rule", rule: "pay-delevel-champion-cost" },
        },
      ]);
      cursor.paidUnits += 1;
      if (cost.bindResultAs) cursor.bindings[cost.bindResultAs] = [cardId];
      return;
    }
    default:
      return assertNever(cost);
  }
}

export function payGrandArchiveAbilityCost(
  cost: GrandArchivePayableCost,
  command: PaymentCommand,
  evaluation: GrandArchiveEvaluationContext,
): GrandArchiveCostPaymentResult {
  return evaluateAbilityCost(cost, command, evaluation);
}

function evaluateAbilityCost(
  cost: GrandArchivePayableCost,
  command: PaymentCommand,
  evaluation: GrandArchiveEvaluationContext,
  preview?: CostPreviewObserver,
): GrandArchiveCostPaymentResult {
  assertGrandArchiveReservePaymentDistinct(command.reservePayment ?? []);
  const costPaymentOrders = indexCostPaymentOrders(command.costPaymentOrders ?? []);
  const cursor: CostCursor = {
    ...(preview ? { preview } : {}),
    reservePaymentIndex: 0,
    selectionIndex: 0,
    reservePayment: command.reservePayment ?? [],
    costSelections: command.costSelections ?? [],
    costPaymentOrders,
    usedCostPaymentOrders: new Set(),
    events: [],
    bindings: {},
    previewState: evaluation.state,
    random: evaluation.state.random,
    paidUnits: 0,
  };
  pay(cost, command, evaluation, cursor, evaluation.controllerId);
  if (cursor.reservePaymentIndex !== cursor.reservePayment.length) {
    throw new Error("Payment includes reserve sources not required by the declared cost");
  }
  if (cursor.selectionIndex !== cursor.costSelections.length) {
    throw new Error("Payment includes cost selections that were not required");
  }
  assertEveryCostPaymentOrderUsed(cursor);
  return { events: cursor.events, paidBindings: cursor.bindings, paidUnits: cursor.paidUnits };
}

/** Runs the same payment traversal as execution, stopping at the first missing
 * declaration. Proposed events are local only; random outcomes are never disclosed. */
export function previewGrandArchiveAbilityCost(
  cost: GrandArchivePayableCost,
  command: PaymentCommand,
  evaluation: GrandArchiveEvaluationContext,
  visibleObjectIds: ReadonlySet<GrandArchiveObjectId>,
  options: { readonly allowTerminalRandomMemory?: boolean } = {},
): GrandArchiveCostPreview {
  return previewCostEvaluation(
    (observer) => evaluateAbilityCost(cost, command, evaluation, observer),
    visibleObjectIds,
    options,
  );
}

function previewCostEvaluation(
  evaluate: (observer: CostPreviewObserver) => GrandArchiveCostPaymentResult,
  visibleObjectIds: ReadonlySet<GrandArchiveObjectId>,
  options: { readonly allowTerminalRandomMemory?: boolean } = {},
): GrandArchiveCostPreview {
  const steps: GrandArchiveCostPreviewStep[] = [];
  let requiresRandomMemoryCommit = false;
  try {
    evaluate({
      visibleObjectIds,
      allowTerminalRandomMemory: options.allowTerminalRandomMemory === true,
      randomMemory: () => {
        requiresRandomMemoryCommit = true;
      },
      step: (step) => {
        if (steps.some((previous) => previous.id === step.id))
          throw new GrandArchiveUnsupportedRuleError(
            "Multiple independent choices share one payment declaration field",
          );
        steps.push(step);
        if (step.status === "missing") throw new MissingCostPreviewInput();
      },
    });
    return {
      status: "ready",
      steps,
      ...(requiresRandomMemoryCommit ? { requiresRandomMemoryCommit: true as const } : {}),
    };
  } catch (error) {
    if (error instanceof MissingCostPreviewInput) return { status: "incomplete", steps };
    if (error instanceof GrandArchiveUnsupportedRuleError)
      return { status: "unavailable", steps, message: error.message };
    if (error instanceof Error && error.constructor === Error) {
      const last = steps.at(-1);
      if (last) steps[steps.length - 1] = { ...last, status: "invalid" };
      return { status: "invalid", steps, message: error.message };
    }
    throw error;
  }
}

/**
 * Pays one atomic declaration containing costs imposed by independent rule sources.
 * Each cost is evaluated in its own source context while sharing one ordered payment cursor.
 */
export function payGrandArchiveContextualCosts(
  costs: readonly GrandArchiveContextualCost[],
  command: GrandArchiveCostPaymentSelection,
): GrandArchiveCostPaymentResult {
  return evaluateContextualCosts(costs, command);
}

/** Preview independent rule-source costs using the execution cursor, preserving
 * each source context and payer. Random costs require a committed continuation. */
export function previewGrandArchiveContextualCosts(
  costs: readonly GrandArchiveContextualCost[],
  command: GrandArchiveCostPaymentSelection,
  visibleObjectIds: ReadonlySet<GrandArchiveObjectId>,
): GrandArchiveCostPreview {
  return previewCostEvaluation(
    (observer) => evaluateContextualCosts(costs, command, observer),
    visibleObjectIds,
  );
}

function evaluateContextualCosts(
  costs: readonly GrandArchiveContextualCost[],
  command: GrandArchiveCostPaymentSelection,
  preview?: CostPreviewObserver,
): GrandArchiveCostPaymentResult {
  assertGrandArchiveReservePaymentDistinct(command.reservePayment ?? []);
  const first = costs[0];
  if (!first) {
    if (
      (command.reservePayment?.length ?? 0) > 0 ||
      (command.costSelections?.length ?? 0) > 0 ||
      (command.costPaymentOrders?.length ?? 0) > 0 ||
      command.costOptionIndex !== undefined ||
      command.payOptionalCost !== undefined
    ) {
      throw new Error("Attack includes payment declarations when no attack cost is required");
    }
    return { events: [], paidBindings: {}, paidUnits: 0 };
  }
  const cursor: CostCursor = {
    ...(preview ? { preview } : {}),
    reservePaymentIndex: 0,
    selectionIndex: 0,
    reservePayment: command.reservePayment ?? [],
    costSelections: command.costSelections ?? [],
    costPaymentOrders: indexCostPaymentOrders(command.costPaymentOrders ?? []),
    usedCostPaymentOrders: new Set(),
    events: [],
    bindings: {},
    previewState: first.evaluation.state,
    random: first.evaluation.state.random,
    paidUnits: 0,
  };
  for (const [index, contextual] of costs.entries()) {
    pay(contextual.cost, command, contextual.evaluation, cursor, contextual.payerId, [index]);
  }
  if (cursor.reservePaymentIndex !== cursor.reservePayment.length) {
    throw new Error("Payment includes reserve sources not required by the declared costs");
  }
  if (cursor.selectionIndex !== cursor.costSelections.length) {
    throw new Error("Payment includes cost selections that were not required");
  }
  assertEveryCostPaymentOrderUsed(cursor);
  return { events: cursor.events, paidBindings: cursor.bindings, paidUnits: cursor.paidUnits };
}

function costPathKey(path: readonly number[]): string {
  if (path.some((segment) => !Number.isSafeInteger(segment) || segment < 0)) {
    throw new Error("Cost payment order paths require non-negative integer segments");
  }
  return path.join(".");
}

function indexCostPaymentOrders(
  declarations: readonly GrandArchiveCostPaymentOrder[],
): ReadonlyMap<string, GrandArchiveCostPaymentOrder> {
  const indexed = new Map<string, GrandArchiveCostPaymentOrder>();
  for (const declaration of declarations) {
    const key = costPathKey(declaration.path);
    if (indexed.has(key))
      throw new Error(`Cost payment order path ${key || "<root>"} is duplicated`);
    indexed.set(key, declaration);
  }
  return indexed;
}

function assertExactCostPermutation(order: readonly number[], length: number): void {
  if (
    order.length !== length ||
    order.some((index) => !Number.isSafeInteger(index) || index < 0 || index >= length) ||
    new Set(order).size !== length
  ) {
    throw new Error("A cost payment order must be an exact permutation of its compound cost");
  }
}

function assertEveryCostPaymentOrderUsed(cursor: CostCursor): void {
  if (cursor.usedCostPaymentOrders.size !== cursor.costPaymentOrders.size) {
    throw new Error("A cost payment order does not address a payable compound cost");
  }
}

function assertNever(value: never): never {
  throw new Error(`Unhandled Grand Archive cost variant: ${JSON.stringify(value)}`);
}
