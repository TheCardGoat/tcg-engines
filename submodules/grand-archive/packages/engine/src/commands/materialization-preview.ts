import type { GrandArchiveVariableDeclaration } from "@tcg/grand-archive-types";
import type { GrandArchiveMatchProgram } from "../kernel/match-program.ts";
import type { GrandArchiveMatchState } from "../game/model.ts";
import type { GrandArchiveDecisionId, GrandArchivePlayerId } from "../game/identity.ts";
import type { GrandArchiveCommand } from "./commands.ts";
import { listGrandArchiveLegalMoves } from "./legal-commands.ts";
import { projectGrandArchiveViewerState } from "../projection/view.ts";
import { GrandArchiveMatchRuntime } from "../procedures/game-flow/runtime.ts";
import {
  type GrandArchiveMaterializationContext,
  GrandArchiveIneligibleMaterializationError,
  collectGrandArchiveCardTargets,
  getGrandArchiveAnnouncementModes,
  grandArchiveTargetingContext,
  inspectGrandArchiveMaterializationPayments,
  prepareGrandArchiveMaterializationAnnouncement,
  validateGrandArchiveChosenVariables,
} from "../procedures/activation/activation.ts";
import {
  previewGrandArchiveAbilityCost,
  type GrandArchiveCostPreviewStep,
} from "../procedures/activation/costs.ts";
import { GrandArchiveUnsupportedRuleError } from "../procedures/effects/evaluation.ts";
import {
  previewGrandArchiveAnnouncement,
  type GrandArchiveAnnouncementPreviewStep,
} from "./announcement-preview.ts";
import {
  createGrandArchiveContributionPreview,
  GrandArchivePaymentPreviewStop,
} from "./contribution-payment-preview.ts";
import {
  createGrandArchiveMemoryPaymentPreview,
  GrandArchiveMemoryPreviewReady,
} from "./memory-payment-preview.ts";

type Command = Extract<GrandArchiveCommand, { move: "materialize" }>;
export interface GrandArchiveMaterializationOrigin {
  readonly command: Command;
  readonly label: string;
  readonly stateVersion: number;
}
function visibleObjects(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
) {
  return projectGrandArchiveViewerState(program, state, playerId).players.flatMap((player) =>
    Object.values(player.zones).flatMap((zone) =>
      zone.visibility === "visible" ? zone.objects : zone.revealedObjects,
    ),
  );
}
/** Natural materialization sources, without enumerating complete bot declarations. */
export function listGrandArchiveMaterializationOrigins(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
): readonly GrandArchiveMaterializationOrigin[] {
  if (!listGrandArchiveLegalMoves(state, playerId).includes("materialize")) return [];
  return visibleObjects(program, state, playerId).flatMap((card) => {
    const command: Command = { move: "materialize", cardId: card.id };
    try {
      prepareGrandArchiveMaterializationAnnouncement(program, state, playerId, command);
      return [{ command, label: `Materialize ${card.name}`, stateVersion: state.stateVersion }];
    } catch (error) {
      if (
        error instanceof GrandArchiveUnsupportedRuleError ||
        (error instanceof Error && error.constructor === Error) ||
        error instanceof GrandArchiveIneligibleMaterializationError
      )
        return [];
      throw error;
    }
  });
}
interface PreviewBase {
  readonly stateVersion: number;
  readonly steps: readonly GrandArchiveAnnouncementPreviewStep[];
  readonly paymentSteps: readonly GrandArchiveCostPreviewStep[];
  readonly ignoredInputIds: readonly string[];
}
export type GrandArchiveMaterializationPreview = PreviewBase &
  (
    | { readonly status: "ready"; readonly command: Command }
    | { readonly status: "incomplete" | "invalid"; readonly message?: string }
    | { readonly status: "unavailable"; readonly message: string }
  );

export function previewGrandArchiveMaterialization(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  request: {
    readonly playerId: GrandArchivePlayerId;
    readonly expectedStateVersion: number;
    readonly command: Command;
    readonly confirmedMemoryAmount?: number;
  },
): GrandArchiveMaterializationPreview {
  return previewMaterialization(program, state, request);
}

function previewMaterialization(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  request: Parameters<typeof previewGrandArchiveMaterialization>[2],
  effect?: {
    readonly context: GrandArchiveMaterializationContext;
    readonly decisionId: GrandArchiveDecisionId;
    readonly stateVersion: number;
  },
): GrandArchiveMaterializationPreview {
  const base: PreviewBase = {
    stateVersion: state.stateVersion,
    steps: [],
    paymentSteps: [],
    ignoredInputIds: [],
  };
  const unavailable = (message: string): GrandArchiveMaterializationPreview => ({
    ...base,
    status: "unavailable",
    message,
  });
  if (request.expectedStateVersion !== state.stateVersion)
    return unavailable("The match changed; refresh the materialization");
  if (!effect && !listGrandArchiveLegalMoves(state, request.playerId).includes("materialize"))
    return unavailable("This player cannot materialize now");
  const visibleIds = new Set(
    visibleObjects(program, state, request.playerId).map((card) => card.id),
  );
  if (!visibleIds.has(request.command.cardId))
    return unavailable("This card is not visible to the player");
  try {
    const prepare = (variables: Command["variables"]) =>
      prepareGrandArchiveMaterializationAnnouncement(
        program,
        state,
        request.playerId,
        {
          ...request.command,
          variables,
        },
        effect?.context,
      );
    const initial = prepare(undefined);
    const variables: GrandArchiveVariableDeclaration[] = [...(initial.resolution?.variables ?? [])];
    if (initial.face.cost.kind !== "memory")
      return unavailable("Materialization requires a memory cost");
    if (typeof initial.face.cost.amount !== "number") {
      const symbol = initial.face.cost.amount.symbol;
      if (effect?.context.payCosts === false)
        variables.push({ kind: "chosen", symbol, minimum: 0, maximum: 0 });
      else if (!variables.some((variable) => variable.symbol === symbol))
        variables.unshift({ kind: "chosen", symbol, minimum: 0 });
    }
    const modesFor = (context: ReturnType<typeof prepare>) =>
      getGrandArchiveAnnouncementModes(
        context.resolution?.modes,
        context.resolution?.effect,
        context.evaluation,
      );
    const preview = previewGrandArchiveAnnouncement({
      state,
      draft: request.command,
      variables,
      evaluate: (chosen) => prepare(chosen).evaluation,
      context: (chosen) => {
        const context = prepare(chosen);
        return {
          evaluation: context.evaluation,
          modeDeclaration: modesFor(context),
          automaticModes: [],
        };
      },
      targets: (modes, evaluation) => {
        const context = prepare(evaluation.variables);
        return {
          declarations: collectGrandArchiveCardTargets(
            program,
            state,
            context.card,
            context.resolution?.targets,
            modes,
          ),
          evaluation: {
            ...evaluation,
            targeting: grandArchiveTargetingContext(
              "materialization",
              context.characteristics.subtypes,
              [context.resolution?.effect, ...modes.map((mode) => mode.effect)],
            ),
          },
        };
      },
      validate: (declaration, modes) => {
        const context = prepare(declaration.variables);
        validateGrandArchiveChosenVariables(
          context.resolution?.variables,
          modes,
          context.evaluation,
        );
      },
    });
    if (preview.status !== "ready") return { ...base, ...preview };
    const {
      variables: _variables,
      modeIds: _modes,
      targets: _targets,
      ...identityAndPayment
    } = request.command;
    const command: Command = { ...identityAndPayment, ...preview.declaration };
    const paymentSteps: GrandArchiveCostPreviewStep[] = [];
    const described = {
      ...base,
      steps: preview.steps,
      ignoredInputIds: preview.ignoredInputIds,
      paymentSteps,
    };
    try {
      inspectGrandArchiveMaterializationPayments(
        program,
        state,
        request.playerId,
        command,
        {
          printedAlternative: (costs, selected) => {
            paymentSteps.push({
              id: "payment:option",
              kind: "cost-option",
              costs,
              status: selected ? "complete" : "missing",
            });
            if (!selected)
              throw new GrandArchivePaymentPreviewStop({
                status: "incomplete",
                steps: paymentSteps,
              });
          },
          cost: (cost, evaluation) => {
            const payment = previewGrandArchiveAbilityCost(cost, command, evaluation, visibleIds);
            paymentSteps.push(...payment.steps);
            if (payment.status !== "ready") throw new GrandArchivePaymentPreviewStop(payment);
          },
          contributions: createGrandArchiveContributionPreview(visibleIds, paymentSteps),
          memory: createGrandArchiveMemoryPaymentPreview(
            command,
            visibleIds,
            paymentSteps,
            request.confirmedMemoryAmount,
          ),
        },
        effect?.context,
      );
    } catch (error) {
      if (error instanceof GrandArchiveMemoryPreviewReady)
        return { ...described, status: "ready", command };
      if (error instanceof GrandArchivePaymentPreviewStop) {
        if (error.result.status === "unavailable")
          return {
            ...described,
            status: "unavailable",
            message: error.result.message ?? "Memory payment preview unavailable",
          };
        if (error.result.status !== "ready")
          return { ...described, status: error.result.status, message: error.result.message };
      }
      if (error instanceof GrandArchiveUnsupportedRuleError)
        return { ...described, status: "unavailable", message: error.message };
      if (
        (error instanceof Error && error.constructor === Error) ||
        error instanceof GrandArchiveIneligibleMaterializationError
      )
        return { ...described, status: "invalid", message: error.message };
      throw error;
    }
    if (preview.requiresRandomModeCommit) return { ...described, status: "ready", command };
    const result = new GrandArchiveMatchRuntime(program, state).probe(
      effect ? effectAnswer(effect.decisionId, effect.stateVersion, command) : command,
      {
        playerId: request.playerId,
        expectedStateVersion: state.stateVersion,
      },
    );
    if (!result.ok) return { ...described, status: "invalid", message: result.message };
    return { ...described, status: "ready", command };
  } catch (error) {
    if (
      error instanceof GrandArchiveUnsupportedRuleError ||
      (error instanceof Error && error.constructor === Error) ||
      error instanceof GrandArchiveIneligibleMaterializationError
    )
      return unavailable(error.message);
    throw error;
  }
}

type EffectCommand = Extract<GrandArchiveCommand, { move: "answer-decision" }>;
type EffectChoice = {
  readonly id: "effect-materialization";
  readonly kind: "effect-materialization";
  readonly status: "missing" | "complete";
  readonly value?: boolean;
};
export type GrandArchiveEffectMaterializationPreview = Omit<PreviewBase, "steps"> & {
  readonly steps: readonly (GrandArchiveAnnouncementPreviewStep | EffectChoice)[];
} & (
    | { readonly status: "ready"; readonly command: EffectCommand }
    | { readonly status: "incomplete" | "invalid"; readonly message?: string }
    | { readonly status: "unavailable"; readonly message: string }
  );

function effectAnswer(
  decisionId: GrandArchiveDecisionId,
  stateVersion: number,
  command: Command,
): EffectCommand {
  const { move: _move, cardId: _cardId, ...answer } = command;
  return { move: "answer-decision", decisionId, stateVersion, answer };
}

/** The suspended resolution, never a client-supplied permission, owns this grant. */
export function previewGrandArchiveEffectMaterialization(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  request: {
    readonly playerId: GrandArchivePlayerId;
    readonly expectedStateVersion: number;
    readonly decisionId: GrandArchiveDecisionId;
    readonly draft: Omit<Command, "move" | "cardId">;
    readonly materialize?: boolean;
    readonly confirmedMemoryAmount?: number;
  },
): GrandArchiveEffectMaterializationPreview {
  const base: PreviewBase = {
    stateVersion: state.stateVersion,
    steps: [],
    paymentSteps: [],
    ignoredInputIds: [],
  };
  const decision = state.decision;
  const pending = state.resolution?.pendingMaterialization;
  if (
    request.expectedStateVersion !== state.stateVersion ||
    decision?.kind !== "announce-effect-materialization" ||
    decision.id !== request.decisionId ||
    decision.playerId !== request.playerId ||
    state.resolution?.stackItemId !== decision.stackItemId ||
    !pending ||
    pending.cardId !== decision.cardId ||
    pending.playerId !== decision.playerId
  )
    return {
      ...base,
      status: "unavailable",
      message: "This player has no matching pending materialization",
    };
  const optional = Boolean(pending.mayDecline);
  const steps: EffectChoice[] = optional
    ? [
        {
          id: "effect-materialization",
          kind: "effect-materialization",
          status: request.materialize === undefined ? "missing" : "complete",
          ...(request.materialize !== undefined ? { value: request.materialize } : {}),
        },
      ]
    : [];
  if (optional && request.materialize === undefined)
    return { ...base, steps, status: "incomplete" };
  if (request.materialize === false)
    return optional
      ? {
          ...base,
          steps,
          status: "ready",
          command: {
            move: "answer-decision",
            decisionId: decision.id,
            stateVersion: decision.stateVersion,
            answer: false,
          },
        }
      : {
          ...base,
          status: "invalid",
          message: "This effect requires the materialization to be announced",
        };
  const preview = previewMaterialization(
    program,
    state,
    {
      playerId: request.playerId,
      expectedStateVersion: request.expectedStateVersion,
      command: { ...request.draft, move: "materialize", cardId: pending.cardId },
      ...(request.confirmedMemoryAmount !== undefined
        ? { confirmedMemoryAmount: request.confirmedMemoryAmount }
        : {}),
    },
    {
      decisionId: decision.id,
      stateVersion: decision.stateVersion,
      context: {
        kind: "effect",
        payCosts: pending.payCosts,
        ignoreElementRequirements: pending.ignoreElementRequirements,
        costModifiers: pending.costModifiers,
      },
    },
  );
  const combined = [...steps, ...preview.steps];
  return preview.status === "ready"
    ? {
        ...preview,
        steps: combined,
        command: effectAnswer(decision.id, decision.stateVersion, preview.command),
      }
    : { ...preview, steps: combined };
}
