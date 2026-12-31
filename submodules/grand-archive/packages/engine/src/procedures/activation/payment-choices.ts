import type { GrandArchiveAbilityCost } from "@tcg/grand-archive-types";
import type { GrandArchiveCounterCostSelection } from "../../commands/commands.ts";
import type { GrandArchiveEvaluationContext } from "../effects/evaluation.ts";
import {
  previewGrandArchiveAbilityCost,
  type GrandArchiveCostPaymentSelection,
  type GrandArchiveCostPreviewStep,
} from "./costs.ts";
import { grandArchiveSelectionOptions, permutations } from "./selection-groups.ts";

type Selection = GrandArchiveCostPaymentSelection;

type CostSelectionStep = Extract<GrandArchiveCostPreviewStep, { kind: "cost-selection" }>;

/** Each counter on an object has the same value. Enumerate each allocation once. */
function* counterAllocations(
  balances: NonNullable<CostSelectionStep["counterAmounts"]>,
  minimum: number,
  maximum: number,
  singleObject: boolean,
): Generator<GrandArchiveCounterCostSelection> {
  // capacity[i] is the most that objects i through the last can pay together.
  const capacity: number[] = [];
  capacity[balances.length] = 0;
  for (let i = balances.length - 1; i >= 0; i--) {
    const amount = balances[i]!.maximum;
    capacity[i] = singleObject ? Math.max(amount, capacity[i + 1]!) : amount + capacity[i + 1]!;
  }
  function* forAmount(n: number) {
    const allocations: GrandArchiveCounterCostSelection["allocations"][number][] = [];
    function* distribute(first: number, left: number): Generator<GrandArchiveCounterCostSelection> {
      if (left === 0) {
        yield { kind: "counter-allocation", allocations: [...allocations] };
        return;
      }
      for (let i = first; i < balances.length && capacity[i]! >= left; i++) {
        const balance = balances[i]!;
        const least = singleObject ? left : Math.max(1, left - capacity[i + 1]!);
        for (let amount = Math.min(balance.maximum, left); amount >= least; amount--) {
          allocations.push({ objectId: balance.objectId, amount });
          yield* distribute(i + 1, left - amount);
          allocations.pop();
        }
      }
    }
    yield* distribute(0, n);
  }
  yield* byPaymentAmount(minimum, maximum, forAmount);
}

/** Offer one way to pay each total before spending the bounded search on
 * other ways to pay the same total. Keep every variant for exhaustive searches. */
function* byPaymentAmount<T>(
  minimum: number,
  maximum: number,
  forAmount: (n: number) => Generator<T>,
): Generator<T> {
  const variants = [];
  for (let n = minimum; n <= maximum; n++) {
    const choices = forAmount(n);
    const first = choices.next();
    if (first.done) continue;
    yield first.value;
    variants.push(choices);
  }
  for (const choices of variants) yield* choices;
}

export function paymentCardGroups<T>(candidates: readonly T[], minimum: number, maximum: number) {
  return byPaymentAmount(minimum, Math.min(candidates.length, maximum), (n) =>
    grandArchiveSelectionOptions(candidates, n, n),
  );
}

/** Include only public identities and cards the payer controls in lookable zones.
 * A private selection must use the dedicated decision flow. */
export function paymentIdentities({ state, controllerId }: GrandArchiveEvaluationContext) {
  return new Set(
    Object.values(state.objects)
      .filter(
        (o) =>
          o.facing === "face-up" ||
          (o.controllerId === controllerId && o.zone !== "main-deck" && o.zone !== "banishment"),
      )
      .map((o) => o.id),
  );
}

/** Let the payment cursor determine the next choice and its candidates.
 * Unsupported or truncated searches can supply examples but cannot rule out a play. */
export function paymentChoices(
  cost: GrandArchiveAbilityCost,
  evaluation: GrandArchiveEvaluationContext,
  limit: number,
) {
  const choices: Selection[] = [];
  const visible = paymentIdentities(evaluation);
  let remaining = limit;
  let exhaustive = true;
  function visit(draft: Selection): void {
    if (--remaining < 0) {
      exhaustive = false;
      return;
    }
    const result = previewGrandArchiveAbilityCost(cost, draft, evaluation, visible);
    if (result.status === "ready") {
      choices.push(draft);
      return;
    }
    if (result.status === "invalid") return;
    const step = result.steps.at(-1);
    if (result.status !== "incomplete" || !step) {
      exhaustive = false;
      return;
    }
    for (const next of extend(draft, step)) {
      visit(next);
      if (remaining < 0) return;
    }
  }
  function* extend(draft: Selection, step: GrandArchiveCostPreviewStep): Generator<Selection> {
    switch (step.kind) {
      case "reserve-payment":
        for (const payment of grandArchiveSelectionOptions(
          step.candidates,
          step.amount,
          step.amount,
        ))
          yield { ...draft, reservePayment: [...(draft.reservePayment ?? []), ...payment] };
        return;
      case "cost-selection": {
        if (step.allowRepeated) {
          if (!step.counterAmounts || step.cost.kind !== "select-and-remove-counters") {
            exhaustive = false;
            return;
          }
          const single = step.cost.singleObject ?? false;
          const available = step.counterAmounts.reduce(
            (n, c) => (single ? Math.max(n, c.maximum) : n + c.maximum),
            0,
          );
          const maximum = Math.min(step.maximum ?? Infinity, available);
          if (maximum > limit) exhaustive = false;
          for (const allocation of counterAllocations(
            step.counterAmounts,
            step.minimum,
            Math.min(limit, maximum),
            single,
          ))
            yield { ...draft, costSelections: [...(draft.costSelections ?? []), allocation] };
          return;
        }
        const ids = step.candidateIds;
        const maximum = Math.min(ids.length, step.maximum ?? Infinity);
        if (maximum > limit) {
          exhaustive = false;
          return;
        }
        for (const group of paymentCardGroups(ids, step.minimum, maximum))
          yield { ...draft, costSelections: [...(draft.costSelections ?? []), group] };
        return;
      }
      case "cost-order": {
        // Order matters when the first payment supplies a binding for the second.
        if (step.costs.length > limit) {
          exhaustive = false;
          return;
        }
        for (const order of permutations(
          step.costs.map((_, i) => i),
          remaining + 1,
        ))
          yield {
            ...draft,
            costPaymentOrders: [...(draft.costPaymentOrders ?? []), { path: step.path, order }],
          };
        return;
      }
      case "optional-cost":
        for (const payOptionalCost of [false, true]) yield { ...draft, payOptionalCost };
        return;
      case "cost-option":
        for (const [costOptionIndex] of step.costs.entries()) yield { ...draft, costOptionIndex };
        return;
      default:
        exhaustive = false;
    }
  }
  visit({});
  return { choices, exhaustive };
}
