import type { GrandArchiveAppliedRule } from "../../rules/state/rule-modifications.ts";
import { grandArchiveFixedReservePayments } from "./payment-contributions.ts";
import { GrandArchiveSharedReserveRequired } from "./shared-reserve.ts";
import type { GrandArchiveCommand } from "../../commands/commands.ts";
import type { GrandArchiveObjectId, GrandArchivePlayerId } from "../../game/identity.ts";
import type { GrandArchiveMatchState } from "../../game/model.ts";
import type { GrandArchiveMatchProgram } from "../../kernel/match-program.ts";
import {
  collectGrandArchiveCardTargets,
  getGrandArchiveAnnouncementModes,
  grandArchiveTargetingContext,
  GrandArchiveIneligibleActivationError,
  inspectGrandArchiveCardActivationPayments,
  listGrandArchiveCardAttackUnits,
  prepareGrandArchiveCardActivationAnnouncement,
  type GrandArchiveCardActivationContext,
  type GrandArchiveMaterializationContext,
  prepareGrandArchiveMaterializationAnnouncement,
  grandArchiveMaterializationPayments,
  GrandArchiveIneligibleMaterializationError,
} from "./activation.ts";
import {
  grandArchiveModeOptions,
  grandArchiveTargetOptions,
  grandArchiveVariableOptions,
} from "./announcement-options.ts";
import { grandArchiveFixedCostIsImpossible, type GrandArchiveFixedPayment } from "./costs.ts";
import { GrandArchiveUnsupportedRuleError } from "../effects/evaluation.ts";

type EffectActivation = NonNullable<GrandArchiveCardActivationContext["effect"]>;
type ActivateCardCommand = Extract<GrandArchiveCommand, { move: "activate-card" }>;

class ActivationAssessmentComplete extends Error {
  constructor(readonly payments: readonly GrandArchiveFixedPayment[] | undefined) {
    super();
  }
}

/** Empty proves a shortfall. Undefined leaves the declaration for the player.
 * Command discovery also reuses concrete reserve payments from this same quote. */
export function grandArchiveActivationPayments(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
  command: ActivateCardCommand,
  limit: number,
  effect?: EffectActivation,
): readonly GrandArchiveFixedPayment[] | undefined {
  let contributions: readonly GrandArchiveAppliedRule[] = [];
  const undecided = () => {
    throw new ActivationAssessmentComplete(undefined);
  };
  try {
    inspectGrandArchiveCardActivationPayments(
      program,
      state,
      playerId,
      command,
      (cost, context) => {
        if (cost.kind === "pay-reserve") {
          throw new ActivationAssessmentComplete(
            grandArchiveFixedReservePayments(cost, contributions, context, limit),
          );
        }
        const short =
          (!contributions.length || effect?.reservePaymentMethod) &&
          grandArchiveFixedCostIsImpossible(cost, context);
        throw new ActivationAssessmentComplete(short ? [] : undefined);
      },
      {
        options(rules) {
          contributions = rules;
        },
        payment: undecided,
      },
      {
        beforePayment(fixed) {
          throw new ActivationAssessmentComplete(fixed === null ? [] : undefined);
        },
        sources: undecided,
        beforeRandom: undecided,
      },
      effect ? { effect } : {},
    );
    return undefined;
  } catch (error) {
    if (error instanceof ActivationAssessmentComplete) return error.payments;
    // A teammate can still contribute to a shared reserve payment.
    if (error instanceof GrandArchiveSharedReserveRequired) return undefined;
    if (error instanceof GrandArchiveIneligibleActivationError) return [];
    if (
      error instanceof GrandArchiveUnsupportedRuleError ||
      (error instanceof Error && error.constructor === Error)
    )
      return undefined;
    throw error;
  }
}

type PreparedPlay =
  | ReturnType<typeof prepareGrandArchiveCardActivationAnnouncement>
  | ReturnType<typeof prepareGrandArchiveMaterializationAnnouncement>;

/** Modes and targets can depend on the announced variables and earlier targets. */
function* playDeclarations(prepared: PreparedPlay, kind: "card-activation" | "materialization") {
  const { card, characteristics, evaluation, resolution } = prepared;
  const { program, state } = evaluation;
  for (const base of grandArchiveVariableOptions(resolution?.variables, evaluation)) {
    const baseEvaluation = { ...evaluation, variables: base };
    const declaration = getGrandArchiveAnnouncementModes(
      resolution?.modes,
      resolution?.effect,
      baseEvaluation,
    );
    for (const { ids, modes } of grandArchiveModeOptions(declaration, baseEvaluation)) {
      const modeVariables = modes.flatMap((mode) => mode.variables ?? []);
      const declarations = collectGrandArchiveCardTargets(
        program,
        state,
        card,
        resolution?.targets,
        modes,
      );
      if (declarations.some((target) => target.method === "random"))
        throw new GrandArchiveUnsupportedRuleError("random targets during eligibility assessment");
      const targeting = grandArchiveTargetingContext(kind, characteristics.subtypes, [
        resolution?.effect,
        ...modes.map((mode) => mode.effect),
      ]);
      for (const variables of grandArchiveVariableOptions(modeVariables, baseEvaluation, base)) {
        for (const targets of grandArchiveTargetOptions(declarations, {
          ...evaluation,
          variables,
          targeting,
        })) {
          yield { modeIds: ids, variables, targets };
        }
      }
    }
  }
}

/**
 * Check a mandatory effect play without spending resources or sampling RNG.
 * Only exclude cards when every supported declaration is impossible. A choice
 * requiring a private or unbounded declaration stays open.
 */
export function grandArchiveEffectActivationIsImpossible(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
  cardId: GrandArchiveObjectId,
  effect: EffectActivation,
): boolean {
  try {
    const attackers = listGrandArchiveCardAttackUnits(
      program,
      state,
      playerId,
      cardId,
      effect.payCosts,
    );
    for (const attackAttackerId of attackers ?? [undefined]) {
      const command: ActivateCardCommand = {
        move: "activate-card",
        cardId,
        ...(attackAttackerId ? { attackAttackerId } : {}),
      };
      const prepared = prepareGrandArchiveCardActivationAnnouncement(
        program,
        state,
        playerId,
        command,
        { effect },
      );
      if (
        prepared.activeKeywords.some(
          (keyword) => keyword.name === "imbue" || keyword.name === "prepare",
        )
      )
        return false;
      for (const declaration of playDeclarations(prepared, "card-activation")) {
        if (
          effect.payCosts === false ||
          grandArchiveActivationPayments(
            program,
            state,
            playerId,
            { ...command, ...declaration },
            1,
            effect,
          )?.length !== 0
        )
          return false;
      }
    }
    return true;
  } catch (error) {
    if (error instanceof GrandArchiveIneligibleActivationError) return true;
    if (
      error instanceof GrandArchiveUnsupportedRuleError ||
      (error instanceof Error && error.constructor === Error)
    )
      return false;
    throw error;
  }
}

/** No payment is attempted; absent declarations and unsupported cases remain unknown. */
export function assessGrandArchiveEffectMaterialization(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
  cardId: GrandArchiveObjectId,
  context: GrandArchiveMaterializationContext,
): "ineligible" | "unpayable" | "unknown" {
  try {
    const prepared = prepareGrandArchiveMaterializationAnnouncement(
      program,
      state,
      playerId,
      { move: "materialize", cardId },
      context,
    );
    let hasDeclaration = false;
    for (const declaration of playDeclarations(prepared, "materialization")) {
      hasDeclaration = true;
      const payments = grandArchiveMaterializationPayments(
        program,
        state,
        playerId,
        { move: "materialize", cardId, ...declaration },
        context,
      );
      if (!payments || payments.length) return "unknown";
    }
    return hasDeclaration ? "unpayable" : "ineligible";
  } catch (error) {
    if (error instanceof GrandArchiveIneligibleMaterializationError) return "ineligible";
    if (
      !(
        error instanceof GrandArchiveUnsupportedRuleError ||
        (error instanceof Error && error.constructor === Error)
      )
    )
      throw error;
  }
  return "unknown";
}

/** Only definite eligibility or fixed-resource failures may exclude a candidate. */
export function grandArchiveEffectMaterializationIsImpossible(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
  cardId: GrandArchiveObjectId,
  context: GrandArchiveMaterializationContext,
): boolean {
  return (
    assessGrandArchiveEffectMaterialization(program, state, playerId, cardId, context) !== "unknown"
  );
}
