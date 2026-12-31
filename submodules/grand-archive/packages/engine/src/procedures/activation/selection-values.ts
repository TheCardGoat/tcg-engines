import type { GrandArchiveTargetDeclaration } from "@tcg/grand-archive-types";
import type { GrandArchiveCardInstance } from "../../game/model.ts";
import { grandArchiveObjectFace } from "../../game/card-runtime.ts";
import { deriveGrandArchiveNumericProperty } from "../../rules/state/continuous.ts";
import {
  compareGrandArchiveNumbers,
  evaluateGrandArchiveAmount,
  matchesGrandArchiveCardFilter,
  type GrandArchiveEvaluationContext,
} from "../effects/evaluation.ts";

/** Costs, declared targets and resolution choices all constrain the complete group. */
export function grandArchiveSelectionMeetsAggregate(
  objects: readonly GrandArchiveCardInstance[],
  constraint: NonNullable<GrandArchiveTargetDeclaration["aggregateConstraint"]>,
  evaluation: GrandArchiveEvaluationContext,
): boolean {
  let total = 0;
  for (const object of objects) {
    if (constraint.operation === "count") {
      if (matchesGrandArchiveCardFilter(object, constraint.filter, evaluation)) total++;
    } else {
      const value = grandArchiveSelectionNumericProperty(
        object,
        constraint.property,
        constraint.basis,
        evaluation,
      );
      if (value === undefined) return false;
      total += value;
    }
  }
  return compareGrandArchiveNumbers(
    total,
    constraint.operator,
    evaluateGrandArchiveAmount(constraint.value, evaluation),
  );
}

export function grandArchiveSelectionNumericProperty(
  object: GrandArchiveCardInstance,
  property: "reserve-cost" | "memory-cost" | "power" | "life" | "level",
  basis: "base" | "current",
  evaluation: GrandArchiveEvaluationContext,
): number | undefined {
  if (basis === "current") return deriveGrandArchiveNumericProperty(object, property, evaluation);
  const face = grandArchiveObjectFace(evaluation.program, object);
  if (property === "reserve-cost" || property === "memory-cost") {
    const kind = property === "reserve-cost" ? "reserve" : "memory";
    return face.cost.kind === kind && typeof face.cost.amount === "number"
      ? face.cost.amount
      : undefined;
  }
  return face.stats[property];
}
