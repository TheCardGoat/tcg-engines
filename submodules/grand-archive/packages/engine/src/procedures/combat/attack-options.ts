import type { GrandArchiveObjectId, GrandArchivePlayerId } from "../../game/identity.ts";
import type { GrandArchiveCommand } from "../../commands/commands.ts";
import type { GrandArchiveMatchProgram } from "../../kernel/match-program.ts";
import type { GrandArchiveMatchState } from "../../game/model.ts";
import {
  grandArchiveAttackDeclarationChoices,
  planGrandArchiveAttackDeclaration,
  type GrandArchiveResolvedAttackCandidates,
} from "./combat.ts";
import { grandArchiveSelectionOptions } from "../activation/selection-groups.ts";
import {
  grandArchiveReservePaymentSourceId,
  previewGrandArchiveContextualCosts,
  type GrandArchiveContextualCost,
  type GrandArchiveCostPaymentSelection,
} from "../activation/costs.ts";
import { GrandArchiveUnsupportedRuleError } from "../effects/evaluation.ts";

/** Follow the same payment cursor as a submitted declaration. In particular,
 * a defender's tax is evaluated at that source but paid by the attacker.
 * The printed attack costs use reserve and reveals from the payer's memory. */
function* grandArchiveAttackPayments(
  costs: readonly GrandArchiveContextualCost[],
): Generator<GrandArchiveCostPaymentSelection> {
  const first = costs[0];
  if (!first) {
    yield {};
    return;
  }
  const zones = first.evaluation.state.zones[first.payerId];
  const visible = new Set([...zones.hand, ...zones.memory]);
  function* fill(
    payment: GrandArchiveCostPaymentSelection,
  ): Generator<GrandArchiveCostPaymentSelection> {
    const preview = previewGrandArchiveContextualCosts(costs, payment, visible);
    if (preview.status === "invalid") return;
    if (preview.status === "ready" && !preview.requiresRandomMemoryCommit) {
      yield payment;
      return;
    }
    const step = preview.steps.at(-1);
    if (preview.status !== "incomplete" || !step || step.status !== "missing")
      throw new GrandArchiveUnsupportedRuleError("attack cost requires a manual declaration");
    if (step.kind === "reserve-payment") {
      const previous = payment.reservePayment ?? [];
      const used = new Set(previous.map(grandArchiveReservePaymentSourceId));
      const eligible = step.candidates.filter(
        (source) => !used.has(grandArchiveReservePaymentSourceId(source)),
      );
      for (const next of grandArchiveSelectionOptions(eligible, step.amount, step.amount)) {
        yield* fill({ ...payment, reservePayment: [...previous, ...next] });
      }
      return;
    }
    if (step.kind === "cost-selection" && !step.allowRepeated) {
      for (const next of grandArchiveSelectionOptions(
        step.candidateIds,
        step.minimum,
        step.maximum ?? step.candidateIds.length,
      )) {
        yield* fill({ ...payment, costSelections: [...(payment.costSelections ?? []), next] });
      }
      return;
    }
    throw new GrandArchiveUnsupportedRuleError(`attack cost selection ${step.kind}`);
  }
  yield* fill({});
}

type DefenderSelection = Pick<DeclareAttack, "targetIds" | "cleavePlayerId" | "delegatePlayerId">;

export function* grandArchiveAttackPaymentOptions(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
  command: DeclareAttack,
  options: Parameters<typeof planGrandArchiveAttackDeclaration>[4],
  limit?: number,
): Generator<GrandArchiveCostPaymentSelection> {
  try {
    const plan = planGrandArchiveAttackDeclaration(program, state, playerId, command, options);
    if (plan.kind === "delegated") {
      yield {};
      return;
    }
    let count = 0;
    for (const payment of grandArchiveAttackPayments(plan.costs)) {
      yield payment;
      if (limit !== undefined && ++count >= limit) return;
    }
  } catch (error) {
    if (error instanceof Error && error.constructor === Error) return;
    if (limit !== undefined && error instanceof GrandArchiveUnsupportedRuleError) return;
    throw error;
  }
}

type DeclareAttack = Extract<GrandArchiveCommand, { move: "declare-attack" }>;

/** Expand only the actual declaration form. Final attacks still go through
 * the command probe for target-specific restrictions, costs, and triggers. */
export function* grandArchiveAttackDeclarationOptions(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
  participants: Pick<DeclareAttack, "attackerId" | "weaponIds" | "attackCardId">,
  targetCandidates: readonly GrandArchiveObjectId[],
  opponents: readonly GrandArchivePlayerId[],
  mode: "ordinary" | "resolved" | "effect",
  limit?: number,
): Generator<{
  readonly selection: DefenderSelection;
  readonly payment: GrandArchiveCostPaymentSelection;
}> {
  const options = {
    ...(mode === "resolved" ? { resolvedAttack: true as const } : {}),
    ...(mode === "effect" ? { effectGranted: true as const } : {}),
  };
  let choices: ReturnType<typeof grandArchiveAttackDeclarationChoices>;
  try {
    choices = grandArchiveAttackDeclarationChoices(program, state, playerId, participants, {
      targetCandidates,
      ...options,
    });
  } catch (error) {
    if (error instanceof Error && error.constructor === Error) return;
    if (limit !== undefined && error instanceof GrandArchiveUnsupportedRuleError) return;
    throw error;
  }
  const targets = choices.orderedTargets ?? [];
  const minimum = choices.hasCleave || choices.delegatePlayerCandidates ? 0 : 1;
  const maximum = Math.min(targets.length, minimum + choices.additionalTargetLimit);
  const declarations = choices.hasCleave
    ? opponents.map((cleavePlayerId) => ({ cleavePlayerId }))
    : (choices.delegatePlayerCandidates
        ?.filter((id) => opponents.includes(id))
        .map((delegatePlayerId) => ({ delegatePlayerId })) ?? [{}]);
  let generated = 0;
  for (const targetIds of grandArchiveSelectionOptions(targets, minimum, maximum)) {
    for (const declaration of declarations) {
      const selection = { targetIds, ...declaration };
      const command = { move: "declare-attack" as const, ...participants, ...selection };
      for (const payment of grandArchiveAttackPaymentOptions(
        program,
        state,
        playerId,
        command,
        options,
        limit,
      )) {
        yield { selection, payment };
        if (limit !== undefined && ++generated >= limit) return;
      }
    }
  }
}

/** A resolved Attack or effect must not strand the player with an empty
 * declaration. Exhaust the finite choices without a command-list cutoff.
 * Unknown costs are not a proof that no legal attack exists. */
export function grandArchiveAttackDeclarationIsPossible(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
  candidates: GrandArchiveResolvedAttackCandidates,
  attackCardId?: GrandArchiveObjectId,
): boolean {
  const weapons = candidates.weaponCandidates;
  const maximum = attackCardId ? Math.min(1, weapons.length) : weapons.length;
  for (const attackerId of candidates.attackerCandidates) {
    for (const weaponIds of grandArchiveSelectionOptions(weapons, 0, maximum)) {
      try {
        const choices = grandArchiveAttackDeclarationOptions(
          program,
          state,
          playerId,
          { attackerId, weaponIds, ...(attackCardId ? { attackCardId } : {}) },
          candidates.targetCandidates,
          candidates.cleavePlayerCandidates,
          attackCardId ? "resolved" : "effect",
        );
        if (!choices.next().done) return true;
      } catch (error) {
        if (error instanceof GrandArchiveUnsupportedRuleError) return true;
        throw error;
      }
    }
  }
  return false;
}
