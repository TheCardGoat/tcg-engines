import {
  evaluateGrandArchiveCondition,
  evaluateGrandArchiveAmount,
  resolveGrandArchiveSubjectObjects,
  type GrandArchiveEvaluationContext,
} from "../effects/evaluation.ts";
import type { GrandArchiveObjectId, GrandArchivePlayerId } from "../../game/identity.ts";
import type { GrandArchiveMatchProgram } from "../../kernel/match-program.ts";
import type { GrandArchiveMatchState } from "../../game/model.ts";
import { collectGrandArchiveActionRules } from "../../rules/state/rule-modifications.ts";

export function activeGrandArchiveRequiredAttackRules(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  attackerId: GrandArchiveObjectId,
  targetIds: readonly GrandArchiveObjectId[],
  playerId: GrandArchivePlayerId,
) {
  const attacker = state.objects[attackerId];
  if (
    !attacker ||
    attacker.zone !== "field" ||
    attacker.controllerId !== playerId ||
    state.turn.playerId !== playerId ||
    state.turn.phase !== "main"
  ) {
    return [];
  }
  const evaluation: GrandArchiveEvaluationContext = {
    program,
    state,
    controllerId: playerId,
    sourceId: attacker.id,
    abilityBearerId: attacker.id,
    candidateId: attacker.id,
    bindings: {},
  };
  return collectGrandArchiveActionRules({
    action: "attack",
    activationKind: "card",
    playerId,
    candidateId: attacker.id,
    fromZone: attacker.zone,
    againstIds: targetIds,
    evaluation,
  }).filter(
    (rule) =>
      rule.effect.mode === "require" &&
      (!rule.effect.condition ||
        evaluateGrandArchiveCondition(rule.effect.condition, rule.evaluation)),
  );
}

/** Declaring an Attack 1.4 counts attempted declarations, including failed ones.
 * A targeted requirement only counts attempts against a specified defender. */
export function unmetGrandArchiveAttackRequirements(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  attackerId: GrandArchiveObjectId,
  playerId: GrandArchivePlayerId,
): readonly (readonly GrandArchiveObjectId[])[] {
  const possibleTargetIds = Object.values(state.objects)
    .filter((object) => object.zone === "field" && object.controllerId !== playerId)
    .map((object) => object.id);
  const pending: GrandArchiveObjectId[][] = [];
  for (const rule of activeGrandArchiveRequiredAttackRules(
    program,
    state,
    attackerId,
    possibleTargetIds,
    playerId,
  )) {
    const minimum = rule.effect.requiredCount
      ? evaluateGrandArchiveAmount(rule.effect.requiredCount.minimum, rule.evaluation)
      : 1;
    const required = rule.effect.against
      ? resolveGrandArchiveSubjectObjects(rule.effect.against, rule.evaluation).map(
          (object) => object.id,
        )
      : [];
    const attempts = state.turn.attackAttempts.filter(
      (attempt) =>
        attempt.attackerId === attackerId &&
        (!required.length || attempt.targetIds.some((targetId) => required.includes(targetId))),
    ).length;
    if (attempts < minimum) pending.push(required);
  }
  return pending;
}
