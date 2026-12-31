import type { GrandArchiveAbilityCost } from "@tcg/grand-archive-types";
import type { GrandArchivePaymentContributionDeclaration } from "../../commands/commands.ts";
import { paymentCardGroups, paymentChoices, paymentIdentities } from "./payment-choices.ts";
import {
  grandArchiveFixedPayment,
  payGrandArchiveAbilityCost,
  type GrandArchiveFixedPayment,
  type GrandArchiveCostPaymentSelection,
} from "./costs.ts";
import type { GrandArchiveProposedEvent } from "../../kernel/events.ts";
import {
  evaluateGrandArchiveAmount,
  matchesGrandArchiveCardFilter,
  resolveGrandArchivePlayers,
  GrandArchiveUnsupportedRuleError,
  type GrandArchiveEvaluationContext,
} from "../effects/evaluation.ts";
import { GrandArchiveTransactionKernel } from "../../kernel/kernel.ts";
import type { GrandArchiveMatchState } from "../../game/model.ts";
import type { GrandArchiveAppliedRule } from "../../rules/state/rule-modifications.ts";

type PaymentCostKind = "memory" | "reserve";

export interface GrandArchivePaymentContributionResult {
  readonly cost: GrandArchiveAbilityCost;
  readonly events: readonly GrandArchiveProposedEvent[];
  readonly paidBindings: GrandArchiveEvaluationContext["bindings"];
  readonly contributed: Readonly<Record<PaymentCostKind, number>>;
  /** Local payment state after all contributions; never committed by this helper. */
  readonly paymentState: GrandArchiveMatchState;
}

/** Read-only visitors share canonical rule discovery and sequential payment state. */
export interface GrandArchivePaymentContributionInspector {
  readonly options: (
    rules: readonly GrandArchiveAppliedRule[],
    declarations: readonly GrandArchivePaymentContributionDeclaration[] | undefined,
  ) => void;
  readonly payment: (
    rule: GrandArchiveAppliedRule,
    declaration: GrandArchivePaymentContributionDeclaration,
  ) => void;
}

/** Generate one rule's declarations in the payment state that precedes it.
 * Discard empty and zero-value contributions exactly as submission does. */
export function contributionOptions(rule: GrandArchiveAppliedRule, limit: number) {
  const declarations: GrandArchivePaymentContributionDeclaration[] = [];
  const { cost, fromZone, paymentOwner, paymentSourceFilter } = rule.effect;
  let exhaustive = true;
  if (cost) {
    const result = paymentChoices(cost, rule.evaluation, limit);
    exhaustive = result.exhaustive;
    for (const choice of result.choices) declarations.push({ ruleId: rule.id, ...choice });
  } else if (fromZone && paymentOwner && paymentSourceFilter) {
    const visible = paymentIdentities(rule.evaluation);
    const owners = resolveGrandArchivePlayers(paymentOwner, rule.evaluation);
    const eligible = Object.values(rule.evaluation.state.objects).flatMap((object) => {
      if (object.zone !== fromZone || !owners.includes(object.ownerId)) return [];
      if (!visible.has(object.id)) {
        exhaustive = false;
        return [];
      }
      return matchesGrandArchiveCardFilter(object, paymentSourceFilter, {
        ...rule.evaluation,
        candidateId: object.id,
      })
        ? [object.id]
        : [];
    });
    for (const paymentSourceIds of paymentCardGroups(eligible, 1, eligible.length)) {
      if (declarations.length >= limit) {
        exhaustive = false;
        break;
      }
      declarations.push({ ruleId: rule.id, paymentSourceIds });
    }
  } else exhaustive = false;
  const choices = declarations.flatMap((declaration) => {
    const payment = structuredPayment(rule, declaration);
    const value = contributionValue(rule, payment);
    return value > 0 ? [{ declaration, value, events: payment.events }] : [];
  });
  return { choices, exhaustive };
}

/** Quote real payments before expanding the product of payment declarations.
 * A sacrificed or rested Reservable may no longer pay the balance. A truncated
 * or dependent search cannot establish a shortfall. */
export function grandArchiveFixedReservePayments(
  cost: Extract<GrandArchiveAbilityCost, { kind: "pay-reserve" }>,
  rules: readonly GrandArchiveAppliedRule[],
  evaluation: GrandArchiveEvaluationContext,
  limit: number,
): readonly GrandArchiveFixedPayment[] | undefined {
  const ordinary = grandArchiveFixedPayment(cost, evaluation, new Map(), 0);
  const payments = ordinary ? [ordinary] : [];
  if (payments.length >= limit) return payments;
  const active = rules.filter((rule) => rule.effect.costKind === "reserve");
  if (!active.length) return payments;
  if (active.length !== 1 || typeof cost.amount !== "number")
    return ordinary ? payments : undefined;
  const { choices, exhaustive } = contributionOptions(active[0]!, 256);
  const kernel = new GrandArchiveTransactionKernel();
  for (const { declaration, value, events } of choices) {
    if (value > cost.amount) continue;
    const after = kernel.transact(evaluation.state, events).state;
    const payment = grandArchiveFixedPayment(
      { ...cost, amount: cost.amount - value },
      { ...evaluation, state: after },
      new Map(),
      0,
    );
    if (!payment) continue;
    payments.push({ ...payment, paymentContributions: [declaration] });
    if (payments.length >= limit) break;
  }
  return payments.length || exhaustive ? payments : undefined;
}

function contributionValue(rule: GrandArchiveAppliedRule, payment: ContributionPayment): number {
  if (!payment.paidUnits) return 0;
  const amount =
    rule.effect.amount === undefined
      ? 1
      : evaluateGrandArchiveAmount(rule.effect.amount, rule.evaluation);
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw new Error("A payment contribution amount must be a non-negative integer");
  return rule.effect.contributionBasis === "per-paid-object" ? amount * payment.paidUnits : amount;
}

interface ContributionPayment {
  readonly events: readonly GrandArchiveProposedEvent[];
  readonly bindings: GrandArchiveEvaluationContext["bindings"];
  readonly paidUnits: number;
}

export function ruleUsesFloatingMemorySource(rule: GrandArchiveAppliedRule | undefined): boolean {
  const filter = rule?.effect.paymentSourceFilter;
  return filter?.kind === "has-keyword" && filter.keyword === "floating-memory";
}

function numericCostAmount(
  cost: GrandArchiveAbilityCost,
  kind: PaymentCostKind,
  evaluation: GrandArchiveEvaluationContext,
  command: GrandArchiveCostPaymentSelection,
): number {
  switch (cost.kind) {
    case "all":
      return cost.costs.reduce(
        (total, child) => total + numericCostAmount(child, kind, evaluation, command),
        0,
      );
    case "one-of": {
      const selected = cost.costs[command.costOptionIndex ?? 0];
      if (!selected) throw new Error("Selected cost option does not exist");
      return numericCostAmount(selected, kind, evaluation, command);
    }
    case "optional":
      return command.payOptionalCost ? numericCostAmount(cost.cost, kind, evaluation, command) : 0;
    case "pay-memory":
      return kind === "memory" ? checkedAmount(cost, evaluation) : 0;
    case "pay-reserve":
      return kind === "reserve" ? checkedAmount(cost, evaluation) : 0;
    default:
      return 0;
  }
}

function checkedAmount(
  cost: Extract<GrandArchiveAbilityCost, { readonly kind: "pay-memory" | "pay-reserve" }>,
  evaluation: GrandArchiveEvaluationContext,
): number {
  const amount = evaluateGrandArchiveAmount(cost.amount, evaluation);
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new Error(`${cost.kind} requires a non-negative integer amount`);
  }
  return amount;
}

function reduceNumericCost(
  cost: GrandArchiveAbilityCost,
  kind: PaymentCostKind,
  reduction: number,
  evaluation: GrandArchiveEvaluationContext,
  command: GrandArchiveCostPaymentSelection,
): GrandArchiveAbilityCost {
  let remaining = reduction;
  const reduce = (current: GrandArchiveAbilityCost): GrandArchiveAbilityCost => {
    switch (current.kind) {
      case "all":
        return {
          kind: "all",
          costs: [reduce(current.costs[0]), ...current.costs.slice(1).map(reduce)],
        };
      case "one-of": {
        const selectedIndex = command.costOptionIndex ?? 0;
        if (!current.costs[selectedIndex]) throw new Error("Selected cost option does not exist");
        const [first, second, ...rest] = current.costs.map((child, index) =>
          index === selectedIndex ? reduce(child) : child,
        );
        if (!first || !second) throw new Error("Alternative cost requires at least two options");
        return {
          kind: "one-of",
          costs: [first, second, ...rest],
        };
      }
      case "optional":
        return command.payOptionalCost ? { ...current, cost: reduce(current.cost) } : current;
      case "pay-memory":
      case "pay-reserve": {
        const currentKind = current.kind === "pay-memory" ? "memory" : "reserve";
        if (currentKind !== kind || remaining === 0) return current;
        const amount = checkedAmount(current, evaluation);
        const applied = Math.min(amount, remaining);
        remaining -= applied;
        return { ...current, amount: amount - applied };
      }
      default:
        return current;
    }
  };
  const result = reduce(cost);
  if (remaining !== 0) {
    throw new Error(`Payment contributions exceed the declared ${kind} cost`);
  }
  return result;
}

function implicitPayment(
  rule: GrandArchiveAppliedRule,
  declaration: GrandArchivePaymentContributionDeclaration,
): ContributionPayment {
  const effect = rule.effect;
  const fromZone = effect.fromZone;
  if (!fromZone || !effect.paymentOwner || !effect.paymentSourceFilter) {
    throw new GrandArchiveUnsupportedRuleError(
      `payment contribution ${rule.id} has neither a cost nor a complete payment-source filter`,
    );
  }
  if ((declaration.costSelections?.length ?? 0) > 0) {
    throw new Error("A filter-based payment contribution cannot include structured selections");
  }
  if (
    (declaration.reservePayment?.length ?? 0) > 0 ||
    (declaration.costPaymentOrders?.length ?? 0) > 0 ||
    declaration.costOptionIndex !== undefined ||
    declaration.payOptionalCost !== undefined
  ) {
    throw new Error("A filter-based contribution cannot include a structured cost declaration");
  }
  const selected = declaration.paymentSourceIds ?? [];
  if (selected.length === 0 || new Set(selected).size !== selected.length) {
    throw new Error("A filter-based payment contribution requires distinct payment sources");
  }
  const owners = resolveGrandArchivePlayers(effect.paymentOwner, rule.evaluation);
  for (const objectId of selected) {
    const object = rule.evaluation.state.objects[objectId];
    if (
      !object ||
      object.zone !== fromZone ||
      !owners.includes(object.ownerId) ||
      !matchesGrandArchiveCardFilter(object, effect.paymentSourceFilter, {
        ...rule.evaluation,
        candidateId: object.id,
      })
    ) {
      throw new Error(`Object ${objectId} is not an eligible payment contribution source`);
    }
  }
  return {
    events: selected.map((objectId) => ({
      type: "object-moved" as const,
      objectId,
      from: fromZone,
      to: "banishment" as const,
      actorId: rule.evaluation.controllerId,
      cause: { kind: "rule" as const, rule: "pay-filtered-cost-contribution" },
    })),
    bindings: {},
    paidUnits: selected.length,
  };
}

function structuredPayment(
  rule: GrandArchiveAppliedRule,
  declaration: GrandArchivePaymentContributionDeclaration,
): ContributionPayment {
  if (!rule.effect.cost) return implicitPayment(rule, declaration);
  if ((declaration.paymentSourceIds?.length ?? 0) > 0) {
    throw new Error("A structured payment contribution cannot include payment source ids");
  }
  const payment = payGrandArchiveAbilityCost(
    rule.effect.cost,
    {
      reservePayment: declaration.reservePayment,
      costSelections: declaration.costSelections,
      costPaymentOrders: declaration.costPaymentOrders,
      costOptionIndex: declaration.costOptionIndex,
      payOptionalCost: declaration.payOptionalCost,
    },
    rule.evaluation,
  );
  return {
    events: payment.events,
    bindings: payment.paidBindings,
    paidUnits: payment.paidUnits,
  };
}

/**
 * Pays every declared optional contribution in declaration order, then reduces only the
 * selected payable reserve/memory components. Card characteristics remain unchanged.
 */
export function applyGrandArchivePaymentContributions(
  cost: GrandArchiveAbilityCost,
  rules: readonly GrandArchiveAppliedRule[],
  declarations: readonly GrandArchivePaymentContributionDeclaration[] | undefined,
  evaluation: GrandArchiveEvaluationContext,
  command: GrandArchiveCostPaymentSelection,
  inspect?: GrandArchivePaymentContributionInspector,
): GrandArchivePaymentContributionResult {
  inspect?.options(
    rules.filter(
      (rule) =>
        rule.effect.costKind &&
        numericCostAmount(cost, rule.effect.costKind, evaluation, command) > 0,
    ),
    declarations,
  );
  const selected = declarations ?? [];
  if (new Set(selected.map((declaration) => declaration.ruleId)).size !== selected.length) {
    throw new Error("A payment contribution rule cannot be declared more than once");
  }
  const rulesById = new Map(rules.map((rule) => [rule.id, rule]));
  let reducedCost = cost;
  const events: GrandArchiveProposedEvent[] = [];
  let paidBindings: GrandArchiveEvaluationContext["bindings"] = {};
  const contributed: Record<PaymentCostKind, number> = { memory: 0, reserve: 0 };
  let paymentState = evaluation.state;
  const paymentKernel = new GrandArchiveTransactionKernel();
  const ordered = [...selected].sort((left, right) => {
    const leftUsesFloatingMemory = ruleUsesFloatingMemorySource(rulesById.get(left.ruleId));
    const rightUsesFloatingMemory = ruleUsesFloatingMemorySource(rulesById.get(right.ruleId));
    return Number(rightUsesFloatingMemory) - Number(leftUsesFloatingMemory);
  });
  for (const declaration of ordered) {
    const activeRule = rulesById.get(declaration.ruleId);
    if (!activeRule)
      throw new Error(`Payment contribution rule ${declaration.ruleId} is not active`);
    const rule: GrandArchiveAppliedRule = {
      ...activeRule,
      evaluation: { ...activeRule.evaluation, state: paymentState },
    };
    const kind = rule.effect.costKind;
    if (!kind) {
      throw new GrandArchiveUnsupportedRuleError(
        `payment contribution ${rule.id} does not identify a cost kind`,
      );
    }
    inspect?.payment(rule, declaration);
    const payment = structuredPayment(rule, declaration);
    if (payment.paidUnits === 0) {
      throw new Error("A declared payment contribution must pay at least one object or counter");
    }
    const contribution = contributionValue(rule, payment);
    const available = numericCostAmount(reducedCost, kind, evaluation, command);
    if (contribution <= 0 || contribution > available) {
      throw new Error(`Payment contribution must pay a positive part of the ${kind} cost`);
    }
    reducedCost = reduceNumericCost(reducedCost, kind, contribution, evaluation, command);
    contributed[kind] += contribution;
    paymentState = paymentKernel.transact(paymentState, payment.events).state;
    events.push(...payment.events);
    paidBindings = { ...paidBindings, ...payment.bindings };
  }
  return { cost: reducedCost, events, paidBindings, contributed, paymentState };
}

/**
 * Find one legal payment before committing a mandatory choice. Contributions
 * can combine. A failed contribution cannot make the normal payment illegal.
 * Fix both memory methods before spending any other resource.
 */
export function grandArchiveFixedMemoryPayment(
  amount: number,
  evaluation: GrandArchiveEvaluationContext,
  memory: number,
  memorySources: ReadonlyMap<
    import("../../game/identity.ts").GrandArchiveObjectId,
    "graveyard" | "field"
  >,
  additional: GrandArchiveAbilityCost | undefined,
  rules: readonly GrandArchiveAppliedRule[],
): GrandArchiveFixedPayment | null | undefined {
  const kernel = new GrandArchiveTransactionKernel();
  const sources = rules
    .filter((rule) => rule.effect.costKind === "memory")
    .sort(
      (a, b) => Number(ruleUsesFloatingMemorySource(b)) - Number(ruleUsesFloatingMemorySource(a)),
    );
  function search(
    index: number,
    remaining: number,
    state: GrandArchiveMatchState,
    chosen: readonly GrandArchivePaymentContributionDeclaration[],
  ): GrandArchiveFixedPayment | null | undefined {
    const current = { ...evaluation, state };
    const ordinary = grandArchiveFixedPayment(
      additional,
      current,
      memorySources,
      Math.max(0, remaining - memory),
    );
    if (ordinary) return chosen.length ? { ...ordinary, paymentContributions: chosen } : ordinary;
    if (ordinary === undefined || remaining === 0) return ordinary;
    let unknown = false;
    for (let i = index; i < sources.length; i++) {
      const source = sources[i]!;
      const options = contributionOptions(
        { ...source, evaluation: { ...source.evaluation, state } },
        256,
      );
      if (!options.exhaustive) unknown = true;
      for (const { declaration: option, value, events } of options.choices) {
        if (value > remaining) continue;
        const nextState = kernel.transact(state, events).state;
        const payment = search(i + 1, remaining - value, nextState, [...chosen, option]);
        if (payment) return payment;
        if (payment === undefined) unknown = true;
      }
    }
    return unknown ? undefined : null;
  }
  return search(0, amount, evaluation.state, []);
}
