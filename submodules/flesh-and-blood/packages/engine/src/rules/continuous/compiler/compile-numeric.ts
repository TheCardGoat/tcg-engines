import type { FabEffect } from "@tcg/flesh-and-blood-types";
import { baseOperations, isBaseNumericOperation } from "../../numeric-operations.ts";
import type { FabNumericSubstage, FabRulesStage } from "../ir.ts";
import { compileActivationCost } from "./compile-activation-cost.ts";
import { dependencyStages } from "./dependencies.ts";
import { atomId, failure, highestStage } from "./helpers.ts";
import type { CompileCursor, FabContinuousCompileResult } from "./types.ts";

export function compileNumeric(
  effect: Extract<FabEffect, { readonly type: "modify-numeric" }>,
  cursor: CompileCursor,
): FabContinuousCompileResult {
  if (effect.property === "count") {
    return failure(
      cursor.effectId,
      cursor.path,
      "unsupported_mechanic",
      "event count is not an object property",
    );
  }
  const dependencies = dependencyStages({
    condition: cursor.condition,
    amount: effect.amount,
    target: effect.target ?? (effect.appliesTo?.next ? { selector: "this-attack" } : null),
  });
  if (!dependencies.ok)
    return failure(cursor.effectId, cursor.path, "unsupported_dependency", dependencies.mechanic);
  const { op } = effect;
  const isBase = isBaseNumericOperation(op);
  const modificationStage: FabRulesStage = isBase ? 7 : 8;
  const operation = isBase ? baseOperations[op] : op;
  const numericSubstage: FabNumericSubstage =
    operation === "set"
      ? 2
      : operation === "multiply"
        ? 3
        : operation === "divide"
          ? 4
          : operation === "add"
            ? 5
            : 6;
  const dependent = dependencies.stages.some((stage) => stage >= modificationStage);
  const substage: FabNumericSubstage = dependent ? 7 : numericSubstage;
  const base = {
    atomId: atomId(cursor.effectId, cursor.path),
    target: effect.target ?? (effect.appliesTo?.next ? { selector: "this-attack" } : null),
    condition: cursor.condition,
    subjectCondition: cursor.subjectCondition ?? null,
    dependencyStages: dependencies.stages,
    applicationStage: highestStage(modificationStage, dependencies.stages),
    substage,
    property: effect.property,
    amount: effect.amount,
    ...(operation === "divide" && effect.rounding ? { rounding: effect.rounding } : {}),
  };
  if (isBase) {
    return {
      ok: true,
      atoms: [{ ...base, kind: "base-numeric", stage: 7, operation: baseOperations[op] }],
    };
  }
  // An explicit play-or-activate modifier or an action or attack price shares one allowance.
  // CR 1.2.2d covers both played attack-cards and activated attack-proxies.
  // CR 8.1.1 also covers non-attack activated actions.
  // Compile the two costs into the same instance, so either choice consumes
  // its next-use limit. An ordinary card cost never changes activation cost.
  const events = effect.appliesTo?.events;
  const companion =
    effect.property === "cost" &&
    (operation === "add" || operation === "subtract") &&
    ((events?.includes("play") && events.includes("activate")) ||
      (events?.length === 1 && (events[0] === "attack" || events[0] === "action")))
      ? compileActivationCost(
          {
            type: "modify-activation-cost",
            op: operation,
            amount: effect.amount,
            duration: effect.duration,
            target: effect.target ?? { selector: "this-attack" },
          },
          { ...cursor, path: [...cursor.path, "activation"] },
        )
      : null;
  if (companion && !companion.ok) return companion;
  return {
    ok: true,
    atoms: [
      {
        ...base,
        kind: "numeric",
        stage: 8,
        operation,
      },
      ...(companion?.atoms ?? []),
    ],
  };
}
