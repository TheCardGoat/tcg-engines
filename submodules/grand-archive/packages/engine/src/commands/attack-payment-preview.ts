import type { GrandArchiveCommand } from "./commands.ts";
import { listGrandArchiveLegalMoves } from "./legal-commands.ts";
import type { GrandArchiveObjectId, GrandArchivePlayerId } from "../game/identity.ts";
import type { GrandArchiveMatchState } from "../game/model.ts";
import type { GrandArchiveMatchProgram } from "../kernel/match-program.ts";
import { projectGrandArchiveViewerState } from "../projection/view.ts";
import {
  previewGrandArchiveContextualCosts,
  type GrandArchiveCostPreviewStep,
  type GrandArchiveCostPaymentSelection,
} from "../procedures/activation/costs.ts";
import {
  grandArchiveAttackDeclarationChoices,
  planGrandArchiveAttackDeclaration,
} from "../procedures/combat/combat.ts";
import { GrandArchiveUnsupportedRuleError } from "../procedures/effects/evaluation.ts";
import { GrandArchiveMatchRuntime } from "../procedures/game-flow/runtime.ts";

type AttackCommand = Extract<GrandArchiveCommand, { move: "declare-attack" }>;
interface PreviewBase {
  readonly stateVersion: number;
  readonly paymentSteps: readonly GrandArchiveCostPreviewStep[];
}
type PaymentCommand = AttackCommand | Extract<GrandArchiveCommand, { move: "answer-decision" }>;
type PaymentPreview<C extends PaymentCommand> = PreviewBase &
  (
    | { readonly status: "ready"; readonly command: C }
    | { readonly status: "incomplete" | "invalid" | "unavailable"; readonly message?: string }
  );

export type GrandArchiveAttackPaymentPreview = PaymentPreview<AttackCommand>;
export type GrandArchiveDelegatedAttackPaymentPreview = PaymentPreview<
  Extract<GrandArchiveCommand, { move: "answer-decision" }>
>;

function visibleAttackObjects(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
) {
  return new Set(
    projectGrandArchiveViewerState(program, state, playerId).players.flatMap((player) =>
      Object.values(player.zones).flatMap((zone) =>
        (zone.visibility === "visible" ? zone.objects : zone.revealedObjects).map(
          (object) => object.id,
        ),
      ),
    ),
  );
}

function quoteAttackPayment<C extends PaymentCommand>(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
  visibleIds: ReadonlySet<GrandArchiveObjectId>,
  declaration: AttackCommand,
  command: C,
  options?: Parameters<typeof planGrandArchiveAttackDeclaration>[4],
): PaymentPreview<C> {
  const stateVersion = state.stateVersion;
  let paymentSteps: readonly GrandArchiveCostPreviewStep[] = [];
  try {
    const plan = planGrandArchiveAttackDeclaration(program, state, playerId, declaration, options);
    if (plan.kind === "attack") {
      const payment = previewGrandArchiveContextualCosts(plan.costs, declaration, visibleIds);
      paymentSteps = payment.steps;
      if (payment.status !== "ready")
        return {
          stateVersion,
          paymentSteps,
          status: payment.status,
          ...(payment.message ? { message: payment.message } : {}),
        };
    }
  } catch (error) {
    if (error instanceof GrandArchiveUnsupportedRuleError)
      return { stateVersion, paymentSteps, status: "unavailable", message: error.message };
    if (error instanceof Error && error.constructor === Error)
      return { stateVersion, paymentSteps, status: "invalid", message: error.message };
    throw error;
  }
  const probe = new GrandArchiveMatchRuntime(program, state).probe(command, {
    playerId,
    expectedStateVersion: stateVersion,
  });
  return probe.ok
    ? { stateVersion, paymentSteps, status: "ready", command }
    : { stateVersion, paymentSteps, status: "invalid", message: probe.message };
}

/** Quotes a concrete attack declaration independently of bot command enumeration.
 * Target/weapon selection precedes this API. Delegated defender decisions require
 * their own continuation after opponent selection; random costs remain unavailable before commitment. */
export function previewGrandArchiveAttackPayment(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  request: {
    readonly playerId: GrandArchivePlayerId;
    readonly expectedStateVersion: number;
    readonly command: AttackCommand;
  },
): GrandArchiveAttackPaymentPreview {
  const base: PreviewBase = { stateVersion: state.stateVersion, paymentSteps: [] };
  const unavailable = (message: string): GrandArchiveAttackPaymentPreview => ({
    ...base,
    status: "unavailable",
    message,
  });
  if (request.expectedStateVersion !== state.stateVersion)
    return unavailable("The match changed; refresh the attack");
  if (!listGrandArchiveLegalMoves(state, request.playerId).includes("declare-attack"))
    return unavailable("This player cannot declare an attack now");
  const visibleIds = visibleAttackObjects(program, state, request.playerId);
  const command = request.command;
  if (
    [
      command.attackerId,
      ...command.targetIds,
      ...(command.weaponIds ?? []),
      ...(command.attackCardId ? [command.attackCardId] : []),
    ].some((id) => !visibleIds.has(id))
  )
    return unavailable("An attack object is not available to this player");
  return quoteAttackPayment(program, state, request.playerId, visibleIds, command, command);
}

export type GrandArchiveAttackDeclarationPreview =
  | {
      readonly status: "ready";
      readonly stateVersion: number;
      readonly delegatePlayerCandidates?: readonly GrandArchivePlayerId[];
      readonly hasCleave: boolean;
      readonly additionalTargetLimit: number;
    }
  | {
      readonly status: "invalid" | "unavailable";
      readonly stateVersion: number;
      readonly message: string;
    };

/** Derives defender-selection shape from validated participants, before targets or costs.
 * This does not certify a complete attack: target-dependent restrictions and payments
 * remain the responsibility of the concrete attack payment preview. */
export function previewGrandArchiveAttackDeclaration(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  request: {
    readonly playerId: GrandArchivePlayerId;
    readonly expectedStateVersion: number;
    readonly command: Pick<AttackCommand, "attackerId" | "weaponIds" | "attackCardId">;
  },
): GrandArchiveAttackDeclarationPreview {
  const stateVersion = state.stateVersion;
  const unavailable = (message: string): GrandArchiveAttackDeclarationPreview => ({
    status: "unavailable",
    stateVersion,
    message,
  });
  if (request.expectedStateVersion !== stateVersion)
    return unavailable("The match changed; refresh the attack");
  if (!listGrandArchiveLegalMoves(state, request.playerId).includes("declare-attack"))
    return unavailable("This player cannot declare an attack now");
  const visibleIds = visibleAttackObjects(program, state, request.playerId);
  if (
    [
      request.command.attackerId,
      ...(request.command.weaponIds ?? []),
      ...(request.command.attackCardId ? [request.command.attackCardId] : []),
    ].some((id) => !visibleIds.has(id))
  )
    return unavailable("An attack object is not available to this player");
  try {
    const choices = grandArchiveAttackDeclarationChoices(
      program,
      state,
      request.playerId,
      request.command,
    );
    return { status: "ready", stateVersion, ...choices };
  } catch (error) {
    if (error instanceof GrandArchiveUnsupportedRuleError) return unavailable(error.message);
    if (error instanceof Error && error.constructor === Error)
      return { status: "invalid", stateVersion, message: error.message };
    throw error;
  }
}

/** Quotes the persisted attack after its opponent has selected a defender. */
export function previewGrandArchiveDelegatedAttackPayment(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  request: {
    readonly playerId: GrandArchivePlayerId;
    readonly expectedStateVersion: number;
    readonly payment: GrandArchiveCostPaymentSelection;
  },
): GrandArchiveDelegatedAttackPaymentPreview {
  const base: PreviewBase = { stateVersion: state.stateVersion, paymentSteps: [] };
  const decision = state.decision;
  if (
    request.expectedStateVersion !== state.stateVersion ||
    decision?.kind !== "pay-delegated-attack" ||
    decision.playerId !== request.playerId
  )
    return {
      ...base,
      status: "unavailable",
      message: "Attack payment is not pending for this player and version",
    };
  const visibleIds = visibleAttackObjects(program, state, request.playerId);
  const command = {
    move: "answer-decision" as const,
    decisionId: decision.id,
    stateVersion: decision.stateVersion,
    answer: request.payment,
  };
  return quoteAttackPayment(
    program,
    state,
    request.playerId,
    visibleIds,
    {
      move: "declare-attack",
      attackerId: decision.attackerId,
      targetIds: decision.targetIds,
      weaponIds: decision.weaponIds,
      ...(decision.attackCardId ? { attackCardId: decision.attackCardId } : {}),
      ...request.payment,
    },
    command,
    {
      delegationResolved: true,
      ...(decision.resolvedAttack ? { resolvedAttack: true } : {}),
    },
  );
}
