import { grandArchiveSelectionOptions } from "./selection-groups.ts";
import type {
  GrandArchiveVariableDeclaration,
  GrandArchiveSelectionCount,
  GrandArchiveTargetDeclaration,
} from "@tcg/grand-archive-types";
import type { GrandArchiveTargetId } from "../../game/identity.ts";
import {
  declareGrandArchiveModes,
  declareGrandArchiveTargets,
  grandArchiveAnnouncementModesHaveLegalSelection,
  grandArchiveSelectionCountBounds,
  grandArchiveSelectionRequiresAll,
  isGrandArchiveTargetCandidate,
  potentialGrandArchiveTargetIds,
  type GrandArchiveAnnouncementModes,
  type GrandArchiveDeclaredModes,
} from "./activation.ts";
import {
  evaluateGrandArchiveCondition,
  evaluateGrandArchiveAmount,
  GrandArchiveUnsupportedRuleError,
  type GrandArchiveEvaluationContext,
} from "../effects/evaluation.ts";

/**
 * Traverse a finite declaration space lazily. A command list may stop after
 * finding enough examples. A proof that no play exists must exhaust the space.
 * Declaration order follows printed mode order, including repeated modes.
 */
function* selections<T>(
  values: readonly T[],
  count: GrandArchiveSelectionCount,
  evaluation: GrandArchiveEvaluationContext,
  repeated = false,
): Generator<readonly T[]> {
  if (grandArchiveSelectionRequiresAll({ count }, evaluation)) {
    yield values;
    return;
  }
  const { minimum, maximum } = grandArchiveSelectionCountBounds({ count }, evaluation);
  if (!values.length) {
    if (minimum === 0) yield [];
    return;
  }
  if (repeated && !Number.isFinite(maximum))
    throw new GrandArchiveUnsupportedRuleError("unbounded repeated announcement selection");
  yield* grandArchiveSelectionOptions(values, minimum, maximum, repeated);
}

export function* grandArchiveModeOptions(
  declaration: GrandArchiveAnnouncementModes | undefined,
  evaluation: GrandArchiveEvaluationContext,
): Generator<GrandArchiveDeclaredModes> {
  if (!declaration) {
    yield declareGrandArchiveModes(undefined, undefined, evaluation);
    return;
  }
  if (declaration.random) {
    if (grandArchiveAnnouncementModesHaveLegalSelection(declaration, evaluation))
      yield declareGrandArchiveModes(declaration, undefined, evaluation, "inspect");
    return;
  }
  const eligible = declaration.modes.filter(
    (mode) => !mode.condition || evaluateGrandArchiveCondition(mode.condition, evaluation),
  );
  for (const ids of selections(
    eligible.map((mode) => mode.id),
    declaration.choose,
    evaluation,
    declaration.allowRepeat,
  ))
    yield declareGrandArchiveModes(declaration, ids, evaluation);
}

type TargetAssignment = Readonly<Record<string, readonly GrandArchiveTargetId[]>>;

export function* grandArchiveTargetOptions(
  declarations: readonly GrandArchiveTargetDeclaration[],
  evaluation: GrandArchiveEvaluationContext,
): Generator<TargetAssignment> {
  const ids = potentialGrandArchiveTargetIds(evaluation.state);
  function* visit(index: number, assignment: TargetAssignment): Generator<TargetAssignment> {
    const declaration = declarations[index];
    if (!declaration) {
      yield assignment;
      return;
    }
    const contextual = { ...evaluation, bindings: { ...evaluation.bindings, ...assignment } };
    const eligible = ids.filter((id) => isGrandArchiveTargetCandidate(id, declaration, contextual));
    for (const selection of selections(
      eligible,
      declaration.count,
      contextual,
      declaration.allowRepeated,
    )) {
      const candidate = { ...assignment, [declaration.id]: selection };
      try {
        declareGrandArchiveTargets(declarations.slice(0, index + 1), candidate, evaluation);
      } catch (error) {
        // The canonical validator enforces shared identities, aggregate
        // constraints and references to earlier target bindings.
        if (error instanceof Error && error.constructor === Error) continue;
        throw error;
      }
      yield* visit(index + 1, candidate);
    }
  }
  yield* visit(0, {});
}

type ChosenVariables = NonNullable<GrandArchiveEvaluationContext["variables"]>;

/**
 * An unbounded symbol stays undeclared for eligibility checks. A fixed target
 * may still be impossible for every value. Any check reading that symbol
 * remains inconclusive. Only candidate enumeration supplies a numeric limit.
 */
export function* grandArchiveVariableOptions(
  declarations: readonly GrandArchiveVariableDeclaration[] | undefined,
  evaluation: GrandArchiveEvaluationContext,
  initial: ChosenVariables = {},
  maximumChosenValue?: number,
): Generator<ChosenVariables> {
  const chosen = declarations?.filter((v) => v.kind === "chosen") ?? [];
  function* visit(index: number, variables: ChosenVariables): Generator<ChosenVariables> {
    const declaration = chosen[index];
    if (!declaration) {
      yield variables;
      return;
    }
    const { symbol } = declaration;
    const context = { ...evaluation, variables: { ...evaluation.variables, ...variables } };
    const minimum = evaluateGrandArchiveAmount(declaration.minimum, context);
    const maximum =
      declaration.maximum === undefined
        ? Infinity
        : evaluateGrandArchiveAmount(declaration.maximum, context);
    const existing = variables[symbol];
    if (existing !== undefined) {
      if (Number.isSafeInteger(existing) && existing >= minimum && existing <= maximum)
        yield* visit(index + 1, variables);
      return;
    }
    const last = Math.min(maximum, maximumChosenValue ?? Infinity);
    if (!Number.isFinite(last)) {
      yield* visit(index + 1, variables);
      return;
    }
    for (let n = minimum; n <= last && Number.isSafeInteger(n); n++)
      yield* visit(index + 1, { ...variables, [symbol]: n });
  }
  yield* visit(0, initial);
}
