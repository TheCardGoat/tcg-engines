import { GrandArchiveSharedReserveRequired } from "../procedures/activation/shared-reserve.ts";
import { proposeGrandArchiveAethercallingLoads } from "../procedures/decisions/glimpse-loads.ts";
import { GrandArchiveTransactionKernel } from "../kernel/kernel.ts";
import { grandArchiveGrantedKeywordsForAction } from "../rules/state/rule-modifications.ts";
import type { GrandArchiveObjectId } from "../game/identity.ts";
import type { GrandArchiveAethercallingLoad } from "./commands.ts";
import {
  createGrandArchiveMemoryPaymentPreview,
  GrandArchiveMemoryPreviewReady,
} from "./memory-payment-preview.ts";
import {
  flattenGrandArchiveAbilities,
  grandArchiveCardIsObject,
  grandArchiveObjectFace,
} from "../game/card-runtime.ts";
import {
  createGrandArchiveContributionPreview,
  GrandArchivePaymentPreviewStop as PaymentPreviewStop,
} from "./contribution-payment-preview.ts";
import type { GrandArchiveVariableDeclaration } from "@tcg/grand-archive-types";
import type { GrandArchiveMatchProgram } from "../kernel/match-program.ts";
import type { GrandArchiveMatchState } from "../game/model.ts";
import type { GrandArchiveDecisionId, GrandArchivePlayerId } from "../game/identity.ts";
import type { GrandArchiveReservePaymentSource } from "./commands.ts";
import type { GrandArchiveCommand } from "./commands.ts";
import { listGrandArchiveLegalMoves } from "./legal-commands.ts";
import {
  grandArchiveObjectHasActiveKeyword,
  grandArchiveObjectActiveKeywords,
} from "../rules/abilities/intrinsic-keywords.ts";
import { projectGrandArchiveViewerState } from "../projection/view.ts";
import { GrandArchiveMatchRuntime } from "../procedures/game-flow/runtime.ts";
import {
  GrandArchiveIneligibleActivationError,
  type GrandArchiveCardActivationContext,
  collectGrandArchiveCardTargets,
  listGrandArchiveCardAttackUnits,
  getGrandArchiveAnnouncementModes,
  grandArchiveTargetingContext,
  inspectGrandArchiveCardActivationPayments,
  prepareGrandArchiveCardActivationAnnouncement,
  validateGrandArchiveChosenVariables,
} from "../procedures/activation/activation.ts";
import {
  previewGrandArchiveAbilityCost,
  listGrandArchiveReservePaymentSources,
  type GrandArchiveCostPreviewStep,
} from "../procedures/activation/costs.ts";
import { GrandArchiveUnsupportedRuleError } from "../procedures/effects/evaluation.ts";
import {
  previewGrandArchiveAnnouncement,
  type GrandArchiveAnnouncementPreviewStep,
} from "./announcement-preview.ts";

type CardCommand = Extract<GrandArchiveCommand, { move: "activate-card" }>;
export interface GrandArchiveCardActivationOrigin {
  readonly command: CardCommand;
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
const originCache = new WeakMap<
  GrandArchiveMatchProgram,
  WeakMap<
    GrandArchiveMatchState,
    Map<GrandArchivePlayerId, readonly GrandArchiveCardActivationOrigin[]>
  >
>();

function isActivationError(error: unknown): error is Error {
  return (
    error instanceof GrandArchiveIneligibleActivationError ||
    (error instanceof Error && error.constructor === Error)
  );
}

/** Visible ordinary, Ephemerate and Brew sources, not a proof that every declaration is payable. */
export function listGrandArchiveCardActivationOrigins(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
): readonly GrandArchiveCardActivationOrigin[] {
  if (!listGrandArchiveLegalMoves(state, playerId).includes("activate-card")) return [];
  let states = originCache.get(program);
  if (!states) {
    states = new WeakMap();
    originCache.set(program, states);
  }
  let players = states.get(state);
  if (!players) {
    players = new Map();
    states.set(state, players);
  }
  const cached = players.get(playerId);
  if (cached) return cached;
  const origins = visibleObjects(program, state, playerId).flatMap((card) =>
    ([undefined, "ephemerate", "brew"] as const).flatMap((activationMethod) => {
      const command: CardCommand = {
        move: "activate-card",
        cardId: card.id,
        ...(activationMethod ? { activationMethod } : {}),
      };
      try {
        // These methods have mandatory zones and active keywords. Ordinary
        // activation still runs canonical permission checks for non-hand sources.
        if (
          activationMethod &&
          (card.zone !== (activationMethod === "ephemerate" ? "graveyard" : "hand") ||
            !grandArchiveObjectHasActiveKeyword(
              program,
              state,
              state.objects[card.id]!,
              activationMethod,
            ))
        )
          return [];
        const attackers = listGrandArchiveCardAttackUnits(program, state, playerId, card.id);
        if (attackers && !attackers.length) return [];
        prepareGrandArchiveCardActivationAnnouncement(program, state, playerId, {
          ...command,
          ...(attackers ? { attackAttackerId: attackers[0] } : {}),
        });
        return [
          {
            command,
            label: `${activationMethod === "brew" ? "Brew" : activationMethod === "ephemerate" ? "Ephemerate" : "Activate"} ${card.name}`,
            stateVersion: state.stateVersion,
          },
        ];
      } catch (error) {
        if (error instanceof GrandArchiveUnsupportedRuleError || isActivationError(error))
          return [];
        throw error;
      }
    }),
  );
  players.set(playerId, origins);
  return origins;
}
type AttackUnitStep = Omit<
  Extract<GrandArchiveAnnouncementPreviewStep, { kind: "targets" }>,
  "kind" | "binding"
> & {
  readonly kind: "attack-unit";
};
type PrepareStep = Omit<Extract<GrandArchiveAnnouncementPreviewStep, { kind: "modes" }>, "kind"> & {
  readonly kind: "prepare";
};
type ImbueStep = {
  readonly id: "imbue";
  readonly kind: "imbue";
  readonly status: "missing" | "complete";
  readonly value?: boolean;
  readonly error?: string;
};
type ImbuePaymentStep = {
  readonly id: "imbue-payment";
  readonly kind: "imbue-payment";
  readonly status: "missing" | "complete" | "invalid";
  readonly candidates: readonly GrandArchiveReservePaymentSource[];
  readonly value?: readonly string[];
  readonly error?: string;
};
type CardStep =
  | GrandArchiveAnnouncementPreviewStep
  | AttackUnitStep
  | PrepareStep
  | ImbueStep
  | ImbuePaymentStep;
function reserveSourceKey(source: GrandArchiveReservePaymentSource): string {
  return source.kind === "card" ? `card:${source.cardId}` : `reservable:${source.objectId}`;
}
interface PreviewBase {
  readonly stateVersion: number;
  readonly steps: readonly CardStep[];
  readonly paymentSteps: readonly GrandArchiveCostPreviewStep[];
  readonly ignoredInputIds: readonly string[];
}
export type GrandArchiveCardActivationPreview = PreviewBase &
  (
    | { readonly status: "ready"; readonly command: CardCommand }
    | { readonly status: "incomplete" | "invalid"; readonly message?: string }
    | { readonly status: "unavailable"; readonly message: string }
  );

/** Ordinary, Ephemerate and Brew declarations share the execution pipeline.
 * Imbue reserve identities precede dependent modes and targets; no bot candidate is used here. */
export function previewGrandArchiveCardActivation(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  request: {
    readonly playerId: GrandArchivePlayerId;
    readonly expectedStateVersion: number;
    readonly command: CardCommand;
    /** Explicit ordered optional-cost choice; [] declines all Prepare abilities. */
    readonly prepareSelection?: readonly number[];
    /** Confirm the amount without choosing or sampling random memory identities. */
    readonly confirmedMemoryAmount?: number;
  },
): GrandArchiveCardActivationPreview {
  return previewCardActivation(program, state, request);
}

function previewCardActivation(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  request: Parameters<typeof previewGrandArchiveCardActivation>[2],
  effect?: {
    readonly context: GrandArchiveCardActivationContext;
    readonly probe?: (command: CardCommand) => ReturnType<GrandArchiveMatchRuntime["probe"]>;
    readonly decisionId: GrandArchiveDecisionId;
    readonly stateVersion: number;
  },
): GrandArchiveCardActivationPreview {
  const prepareAnnouncement = (command: CardCommand) =>
    prepareGrandArchiveCardActivationAnnouncement(
      program,
      state,
      request.playerId,
      command,
      effect?.context,
    );
  const prefixSteps: CardStep[] = [];
  const withPrefix = (steps: readonly CardStep[]) => {
    const merged = new Map(prefixSteps.map((step) => [step.id, step]));
    for (const step of steps) merged.set(step.id, step);
    return [...merged.values()];
  };
  const base: PreviewBase = {
    stateVersion: state.stateVersion,
    steps: prefixSteps,
    paymentSteps: [],
    ignoredInputIds: [],
  };
  const unavailable = (message: string): GrandArchiveCardActivationPreview => ({
    ...base,
    status: "unavailable",
    message,
  });
  if (request.expectedStateVersion !== state.stateVersion)
    return unavailable("The match changed; refresh the activation");
  if (!effect && !listGrandArchiveLegalMoves(state, request.playerId).includes("activate-card"))
    return unavailable("This player cannot activate a card now");
  const visibleIds = new Set(
    visibleObjects(program, state, request.playerId).map((card) => card.id),
  );
  // A validated Glimpse context exposes its looked-at cards only to its chooser.
  for (const id of effect?.context.starcalling?.cardIds ?? []) visibleIds.add(id);
  if (!visibleIds.has(request.command.cardId))
    return unavailable("This card is not visible to the player");
  if (
    request.command.activationMethod !== undefined &&
    request.command.activationMethod !== "ephemerate" &&
    request.command.activationMethod !== "brew" &&
    !(request.command.activationMethod === "starcalling" && effect?.context.starcalling)
  )
    return unavailable("This activation method requires a separate payment declaration context");
  try {
    const attackers = listGrandArchiveCardAttackUnits(
      program,
      state,
      request.playerId,
      request.command.cardId,
      effect?.context.effect?.payCosts !== false,
    );
    if (attackers) {
      const eligible = attackers.filter((id) => visibleIds.has(id));
      if (!eligible.length) return unavailable("No eligible unit can perform this attack");
      // Validate source authority, elements and timing before offering any declaration.
      prepareAnnouncement({
        ...request.command,
        attackAttackerId: eligible[0],
        revealForImbue: undefined,
        variables: undefined,
      });
      const selected = request.command.attackAttackerId;
      const invalid = selected !== undefined && !eligible.includes(selected);
      prefixSteps.push({
        id: "attack-unit",
        kind: "attack-unit",
        candidateIds: eligible,
        minimum: 1,
        maximum: 1,
        ordered: false,
        allowRepeated: false,
        ...(selected !== undefined ? { value: [selected] } : {}),
        status: selected === undefined ? "missing" : invalid ? "invalid" : "complete",
        ...(invalid ? { error: "Choose an eligible unit to perform this attack" } : {}),
      });
      if (selected === undefined || invalid)
        return { ...base, status: invalid ? "invalid" : "incomplete" };
    }
    const { prepareAbilityIndexes: _oldPrepare, ...withoutPrepare } = request.command;
    const baseline = prepareAnnouncement({
      ...withoutPrepare,
      revealForImbue: undefined,
      variables: undefined,
    });
    const selection = request.prepareSelection ?? request.command.prepareAbilityIndexes;
    let draftCommand = request.command;
    if (baseline.paysCosts && baseline.prepareKeywords.length) {
      const invalid =
        selection !== undefined &&
        (new Set(selection).size !== selection.length ||
          selection.some(
            (index) =>
              !Number.isSafeInteger(index) || index < 0 || index >= baseline.prepareKeywords.length,
          ));
      prefixSteps.push({
        id: "prepare",
        kind: "prepare",
        minimum: 0,
        maximum: baseline.prepareKeywords.length,
        allowRepeated: false,
        options: baseline.prepareKeywords.map(({ keyword }, index) => ({
          id: String(index),
          text: `Prepare ${index + 1} — ${typeof keyword.value === "number" ? `Remove ${keyword.value} preparation counter${keyword.value === 1 ? "" : "s"}` : "Pay the declared preparation cost"}`,
        })),
        ...(selection !== undefined ? { value: selection.map(String) } : {}),
        status: selection === undefined ? "missing" : invalid ? "invalid" : "complete",
        ...(invalid ? { error: "Choose each active Prepare ability at most once" } : {}),
      });
      if (selection === undefined || invalid)
        return { ...base, status: invalid ? "invalid" : "incomplete" };
      const first = selection[0];
      draftCommand = {
        ...withoutPrepare,
        ...(first !== undefined
          ? { prepareAbilityIndexes: [first, ...selection.slice(1)] as const }
          : {}),
      };
    } else if (selection !== undefined) {
      return unavailable("This card has no active Prepare ability");
    }
    let imbueVariables: CardCommand["variables"] = {};
    if (baseline.paysCosts && baseline.imbueKeywords.length) {
      const reveal = draftCommand.revealForImbue;
      prefixSteps.push({
        id: "imbue",
        kind: "imbue",
        status: reveal === undefined ? "missing" : "complete",
        ...(reveal !== undefined ? { value: reveal } : {}),
      });
      if (reveal === undefined) return { ...base, status: "incomplete" };
      if (reveal) {
        // Threshold variables must be known before canonical preparation derives Imbue.
        const numbers = previewGrandArchiveAnnouncement({
          state,
          draft: { variables: draftCommand.variables },
          variables: baseline.imbueVariables,
          evaluate: (variables) => ({ ...baseline.prepareEvaluation, variables }),
          context: (variables) => ({
            evaluation: { ...baseline.prepareEvaluation, variables },
            automaticModes: [],
          }),
          targets: (_, evaluation) => ({ declarations: [], evaluation }),
          validate: () => {},
        });
        prefixSteps.push(...numbers.steps);
        if (numbers.status === "unavailable") return unavailable(numbers.message);
        if (numbers.status !== "ready")
          return {
            ...base,
            status: numbers.status,
            ...(numbers.message ? { message: numbers.message } : {}),
          };
        imbueVariables = numbers.declaration.variables ?? {};
        const candidates = listGrandArchiveReservePaymentSources(
          program,
          state,
          request.playerId,
          draftCommand.cardId,
        ).filter((source) =>
          visibleIds.has(source.kind === "card" ? source.cardId : source.objectId),
        );
        const keys = new Set(candidates.map(reserveSourceKey));
        const chosen = draftCommand.reservePayment?.map(reserveSourceKey);
        const invalid =
          chosen !== undefined &&
          (new Set(chosen).size !== chosen.length || chosen.some((id) => !keys.has(id)));
        prefixSteps.push({
          id: "imbue-payment",
          kind: "imbue-payment",
          candidates,
          status: chosen === undefined ? "missing" : invalid ? "invalid" : "complete",
          ...(chosen !== undefined ? { value: chosen } : {}),
          ...(invalid ? { error: "Choose each eligible reserve source at most once" } : {}),
        });
        if (chosen === undefined || invalid)
          return { ...base, status: invalid ? "invalid" : "incomplete" };
      }
    } else if (draftCommand.revealForImbue !== undefined) {
      return unavailable("This card has no active Imbue ability");
    }
    const prepare = (variables: CardCommand["variables"]) =>
      prepareAnnouncement({
        ...draftCommand,
        variables: { ...imbueVariables, ...variables },
      });
    const initial = prepare(undefined);
    const variables: GrandArchiveVariableDeclaration[] = [
      ...initial.prepareVariables,
      ...initial.alternativeVariables,
      ...(initial.paysCosts ? initial.kindleVariables : []),
      ...(draftCommand.revealForImbue ? initial.imbueVariables : []),
      ...(initial.resolution?.variables ?? []),
    ];
    const printedCost = initial.face.cost;
    if (
      initial.paysCosts &&
      !initial.alternativeKeyword &&
      !initial.activatedViaBrew &&
      printedCost.kind !== "none" &&
      typeof printedCost.amount !== "number"
    ) {
      const symbol = printedCost.amount.symbol;
      if (!variables.some((variable) => variable.symbol === symbol))
        variables.unshift({ kind: "chosen", symbol, minimum: 0 });
    }
    if (
      printedCost.kind !== "none" &&
      typeof printedCost.amount !== "number" &&
      (!initial.paysCosts ||
        (printedCost.kind === "reserve" && effect?.context.effect?.waiveReserveCost))
    ) {
      // Cost 9.2 constrains only a printed variable base cost, not additional-cost X.
      variables.push({ kind: "chosen", symbol: printedCost.amount.symbol, minimum: 0, maximum: 0 });
    }
    const evaluate = (chosen: CardCommand["variables"]) => prepare(chosen).evaluation;
    const modesFor = (context: ReturnType<typeof prepare>) =>
      getGrandArchiveAnnouncementModes(
        context.resolution?.modes,
        context.resolution?.effect,
        context.evaluation,
      );
    const preview = previewGrandArchiveAnnouncement({
      state,
      draft: draftCommand,
      variables,
      evaluate,
      context: (chosen) => {
        const prepared = prepare(chosen);
        return {
          evaluation: prepared.evaluation,
          modeDeclaration: modesFor(prepared),
          automaticModes: [],
        };
      },
      targets: (modes, evaluation) => {
        const prepared = prepare(evaluation.variables);
        return {
          declarations: collectGrandArchiveCardTargets(
            program,
            state,
            prepared.card,
            prepared.resolution?.targets,
            modes,
          ),
          evaluation: {
            ...evaluation,
            targeting: grandArchiveTargetingContext(
              "card-activation",
              prepared.characteristics.subtypes,
              [prepared.resolution?.effect, ...modes.map((mode) => mode.effect)],
            ),
          },
        };
      },
      validate: (declaration, modes) => {
        const prepared = prepare(declaration.variables);
        validateGrandArchiveChosenVariables(
          prepared.resolution?.variables,
          modes,
          prepared.evaluation,
        );
      },
    });
    if (preview.status !== "ready")
      return { ...base, ...preview, steps: withPrefix(preview.steps) };
    const {
      variables: _variables,
      modeIds: _modeIds,
      targets: _targets,
      ...identityAndPayment
    } = draftCommand;
    const command: CardCommand = { ...identityAndPayment, ...preview.declaration };
    const prepared = prepare(command.variables);
    // Pure object activations have no resolution declarations to change after
    // payment. Inspect every printed ability, including inactive restrictions:
    // a random banishment could activate one. All other cards must continue
    // through canonical post-payment validation without sampling randomness.
    const paymentIndependent =
      grandArchiveCardIsObject(prepared.face) &&
      !attackers &&
      !flattenGrandArchiveAbilities(prepared.face.abilities).some(
        (ability) => ability.kind === "card-resolution" || ability.kind === "ability-modifier",
      ) &&
      collectGrandArchiveCardTargets(program, state, prepared.card, undefined, []).length === 0;
    const paymentSteps: GrandArchiveCostPreviewStep[] = [];
    const described = {
      ...base,
      steps: withPrefix(preview.steps),
      ignoredInputIds: preview.ignoredInputIds,
      paymentSteps,
    };
    try {
      inspectGrandArchiveCardActivationPayments(
        program,
        state,
        request.playerId,
        command,
        (cost, evaluation, costOptionLabels) => {
          const payment = previewGrandArchiveAbilityCost(cost, command, evaluation, visibleIds);
          paymentSteps.push(
            ...payment.steps
              .filter((step) => !draftCommand.revealForImbue || step.kind !== "reserve-payment")
              .map((step) =>
                step.kind === "cost-option" && costOptionLabels?.length === step.costs.length
                  ? { ...step, labels: costOptionLabels }
                  : step,
              ),
          );
          if (
            draftCommand.revealForImbue &&
            payment.status === "incomplete" &&
            payment.steps.at(-1)?.kind === "reserve-payment"
          ) {
            throw new Error(
              "The chosen Imbue reserve sources do not cover this payment. Revise the reserve selection.",
            );
          }
          if (payment.status !== "ready") throw new PaymentPreviewStop(payment);
        },
        createGrandArchiveContributionPreview(visibleIds, paymentSteps),
        createGrandArchiveMemoryPaymentPreview(
          command,
          visibleIds,
          paymentSteps,
          request.confirmedMemoryAmount,
          paymentIndependent ? "terminal" : "continue-deterministic",
        ),
        effect?.context,
      );
    } catch (error) {
      if (
        error instanceof GrandArchiveMemoryPreviewReady ||
        error instanceof GrandArchiveSharedReserveRequired
      )
        return { ...described, status: "ready", command };
      if (error instanceof PaymentPreviewStop) {
        if (error.result.status === "unavailable")
          return {
            ...described,
            status: "unavailable",
            message: error.result.message ?? "Payment preview unavailable",
          };
        if (error.result.status === "incomplete" || error.result.status === "invalid")
          return {
            ...described,
            status: error.result.status,
            ...(error.result.message ? { message: error.result.message } : {}),
          };
      }
      if (error instanceof GrandArchiveUnsupportedRuleError)
        return { ...described, status: "unavailable", message: error.message };
      if (isActivationError(error))
        return { ...described, status: "invalid", message: error.message };
      throw error;
    }
    if (preview.requiresRandomModeCommit) return { ...described, status: "ready", command };
    const result = effect?.probe
      ? effect.probe(command)
      : new GrandArchiveMatchRuntime(program, state).probe(
          effect ? effectAnswer(effect.decisionId, effect.stateVersion, command) : command,
          {
            playerId: request.playerId,
            expectedStateVersion: state.stateVersion,
          },
        );
    if (!result.ok) return { ...described, status: "invalid", message: result.message };
    return { ...described, status: "ready", command };
  } catch (error) {
    if (error instanceof GrandArchiveUnsupportedRuleError || isActivationError(error))
      return unavailable(error.message);
    throw error;
  }
}

type EffectCommand = Extract<GrandArchiveCommand, { move: "answer-decision" }>;
type EffectChoice = {
  readonly id: "effect-activation";
  readonly kind: "effect-activation";
  readonly status: "missing" | "complete";
  readonly value?: boolean;
};
export type GrandArchiveEffectActivationPreview = Omit<PreviewBase, "steps"> & {
  readonly steps: readonly (CardStep | EffectChoice)[];
} & (
    | { readonly status: "ready"; readonly command: EffectCommand }
    | { readonly status: "incomplete" | "invalid"; readonly message?: string }
    | { readonly status: "unavailable"; readonly message: string }
  );
function effectAnswer(
  decisionId: GrandArchiveDecisionId,
  stateVersion: number,
  command: CardCommand,
): EffectCommand {
  const {
    move: _move,
    cardId: _cardId,
    activationMethod: _method,
    brewIngredientIds: _ingredients,
    ...answer
  } = command;
  return { move: "answer-decision", decisionId, stateVersion, answer };
}

/** Preview only the activation granted by the current suspended resolution. */
export function previewGrandArchiveEffectActivation(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  request: {
    readonly playerId: GrandArchivePlayerId;
    readonly expectedStateVersion: number;
    readonly decisionId: GrandArchiveDecisionId;
    readonly draft: Omit<CardCommand, "move" | "cardId" | "activationMethod" | "brewIngredientIds">;
    readonly activate?: boolean;
    readonly prepareSelection?: readonly number[];
    readonly confirmedMemoryAmount?: number;
  },
): GrandArchiveEffectActivationPreview {
  const base: PreviewBase = {
    stateVersion: state.stateVersion,
    steps: [],
    paymentSteps: [],
    ignoredInputIds: [],
  };
  const decision = state.decision;
  const pending = state.resolution?.pendingActivation;
  if (
    request.expectedStateVersion !== state.stateVersion ||
    decision?.kind !== "announce-effect-activation" ||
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
      message: "This player has no matching pending activation",
    };
  const steps: EffectChoice[] = pending.mayDecline
    ? [
        {
          id: "effect-activation",
          kind: "effect-activation",
          status: request.activate === undefined ? "missing" : "complete",
          ...(request.activate !== undefined ? { value: request.activate } : {}),
        },
      ]
    : [];
  if (pending.mayDecline && request.activate === undefined)
    return { ...base, steps, status: "incomplete" };
  if (request.activate === false)
    return pending.mayDecline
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
          message: "This effect requires the activation to be announced",
        };
  const preview = previewCardActivation(
    program,
    state,
    {
      playerId: request.playerId,
      expectedStateVersion: request.expectedStateVersion,
      command: { ...request.draft, move: "activate-card", cardId: pending.cardId },
      ...(request.prepareSelection !== undefined
        ? { prepareSelection: request.prepareSelection }
        : {}),
      ...(request.confirmedMemoryAmount !== undefined
        ? { confirmedMemoryAmount: request.confirmedMemoryAmount }
        : {}),
    },
    {
      decisionId: decision.id,
      stateVersion: decision.stateVersion,
      context: {
        effect: {
          payCosts: pending.payCosts,
          ...(pending.reservePaymentMethod
            ? { reservePaymentMethod: pending.reservePaymentMethod }
            : {}),
          ...(pending.asSongCopy ? { asSongCopy: true as const } : {}),
          ...(pending.waiveReserveCost ? { waiveReserveCost: true as const } : {}),
          ignoreElementRequirements: pending.ignoreElementRequirements,
          ...(pending.speed ? { speed: pending.speed } : {}),
          costModifiers: pending.costModifiers,
        },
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

export type GrandArchiveStarcallingPreview = PreviewBase &
  (
    | { readonly status: "ready"; readonly command: EffectCommand }
    | { readonly status: "incomplete" | "invalid"; readonly message?: string }
    | { readonly status: "unavailable"; readonly message: string }
  );

/** A Glimpse grants a scoped activation, independent of bot payment enumeration. */
export function previewGrandArchiveStarcalling(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  request: {
    readonly playerId: GrandArchivePlayerId;
    readonly expectedStateVersion: number;
    readonly decisionId: GrandArchiveDecisionId;
    readonly cardId: GrandArchiveObjectId;
    readonly bottom: readonly GrandArchiveObjectId[];
    readonly loads?: readonly GrandArchiveAethercallingLoad[];
    readonly draft: Omit<CardCommand, "move" | "cardId" | "activationMethod" | "brewIngredientIds">;
    readonly prepareSelection?: readonly number[];
    readonly confirmedMemoryAmount?: number;
  },
): GrandArchiveStarcallingPreview {
  const base: PreviewBase = {
    stateVersion: state.stateVersion,
    steps: [],
    paymentSteps: [],
    ignoredInputIds: [],
  };
  const decision = state.decision;
  const resolution = state.resolution;
  const pending = resolution?.pendingGlimpse;
  if (
    request.expectedStateVersion !== state.stateVersion ||
    decision?.kind !== "resolve-glimpse" ||
    decision.id !== request.decisionId ||
    decision.playerId !== request.playerId ||
    resolution?.stackItemId !== decision.stackItemId ||
    !pending ||
    pending.cardIds.length !== decision.cardIds.length ||
    decision.cardIds.some((id) => !pending.cardIds.includes(id)) ||
    !decision.cardIds.includes(request.cardId)
  )
    return {
      ...base,
      status: "unavailable",
      message: "This player has no matching looked-at Starcall card",
    };
  try {
    const deck = state.zones[request.playerId]["main-deck"];
    if (decision.cardIds.some((id) => !deck.includes(id)))
      throw new Error("A glimpsed card left the deck");
    const loads = request.loads ?? [];
    const loadEvents = proposeGrandArchiveAethercallingLoads(
      program,
      state,
      loads,
      decision.cardIds,
      request.playerId,
    );
    const loaded = new Set(loads.map((load) => load.cardId));
    if (loaded.has(request.cardId)) throw new Error("A card cannot be both loaded and Starcalled");
    const remaining = decision.cardIds.filter((id) => id !== request.cardId && !loaded.has(id));
    if (
      request.bottom.length !== remaining.length ||
      new Set(request.bottom).size !== request.bottom.length ||
      request.bottom.some((id) => !remaining.includes(id))
    )
      throw new Error("Starcalling must put every other glimpsed card on the bottom");
    const prepared = loadEvents.length
      ? new GrandArchiveTransactionKernel().transact(state, loadEvents).state
      : state;
    const grantedKeyword = grandArchiveGrantedKeywordsForAction(
      program,
      prepared,
      request.playerId,
      "glimpse",
      request.cardId,
    ).find((keyword) => keyword.name === "starcalling");
    const answer = (command: CardCommand): EffectCommand => {
      const {
        move: _move,
        activationMethod: _method,
        brewIngredientIds: _ingredients,
        ...declaration
      } = command;
      return {
        move: "answer-decision",
        decisionId: decision.id,
        stateVersion: decision.stateVersion,
        answer: {
          ...declaration,
          kind: "starcall",
          bottom: request.bottom,
          ...(loads.length ? { loads } : {}),
        },
      };
    };
    const preview = previewCardActivation(
      program,
      prepared,
      {
        playerId: request.playerId,
        expectedStateVersion: prepared.stateVersion,
        command: {
          ...request.draft,
          move: "activate-card",
          cardId: request.cardId,
          activationMethod: "starcalling",
        },
        ...(request.prepareSelection !== undefined
          ? { prepareSelection: request.prepareSelection }
          : {}),
        ...(request.confirmedMemoryAmount !== undefined
          ? { confirmedMemoryAmount: request.confirmedMemoryAmount }
          : {}),
      },
      {
        decisionId: decision.id,
        stateVersion: decision.stateVersion,
        context: {
          starcalling: { cardIds: pending.cardIds, ...(grantedKeyword ? { grantedKeyword } : {}) },
        },
        probe: (command) =>
          new GrandArchiveMatchRuntime(program, state).probe(answer(command), {
            playerId: request.playerId,
            expectedStateVersion: state.stateVersion,
          }),
      },
    );
    return preview.status === "ready"
      ? { ...preview, stateVersion: state.stateVersion, command: answer(preview.command) }
      : { ...preview, stateVersion: state.stateVersion };
  } catch (error) {
    if (error instanceof GrandArchiveUnsupportedRuleError)
      return { ...base, status: "unavailable", message: error.message };
    if (isActivationError(error)) return { ...base, status: "invalid", message: error.message };
    throw error;
  }
}

/** Discover every scoped Starcall origin without generating payments or target combinations. */
export function listGrandArchiveStarcallingOrigins(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
): readonly {
  readonly cardId: GrandArchiveObjectId;
  readonly label: string;
  readonly stateVersion: number;
}[] {
  const decision = state.decision;
  const pending = state.resolution?.pendingGlimpse;
  if (
    decision?.kind !== "resolve-glimpse" ||
    decision.playerId !== playerId ||
    state.resolution?.stackItemId !== decision.stackItemId ||
    !pending ||
    pending.cardIds.length !== decision.cardIds.length ||
    decision.cardIds.some((id) => !pending.cardIds.includes(id))
  )
    return [];
  return decision.cardIds.flatMap((id) => {
    const card = state.objects[id];
    if (!card || card.ownerId !== playerId || card.zone !== "main-deck") return [];
    const grantedKeyword = grandArchiveGrantedKeywordsForAction(
      program,
      state,
      playerId,
      "glimpse",
      id,
    ).find((keyword) => keyword.name === "starcalling");
    if (
      !grantedKeyword &&
      !grandArchiveObjectActiveKeywords(program, state, card).some(
        (keyword) => keyword.name === "starcalling",
      )
    )
      return [];
    try {
      prepareGrandArchiveCardActivationAnnouncement(
        program,
        state,
        playerId,
        { move: "activate-card", cardId: id, activationMethod: "starcalling" },
        {
          starcalling: { cardIds: decision.cardIds, ...(grantedKeyword ? { grantedKeyword } : {}) },
        },
      );
    } catch (error) {
      if (isActivationError(error)) return [];
      throw error;
    }
    return [
      {
        cardId: id,
        label: `Starcall ${grandArchiveObjectFace(program, card).name}`,
        stateVersion: state.stateVersion,
      },
    ];
  });
}
