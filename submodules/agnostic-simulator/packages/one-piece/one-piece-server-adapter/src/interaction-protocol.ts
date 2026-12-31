import type {
  GameCommand,
  MatchSeat,
  LegalCommandDescriptor,
  PlayerView,
  ProjectedActionCandidate,
  ProjectedDecision,
  ProjectedDecisionKind,
  ProjectedDecisionStep,
  ProjectedEntityCandidate,
  PromptResolution,
} from "@tcg/op-engine";
import {
  INTERACTION_PROTOCOL_VERSION,
  type EngineInteractionView,
  type EntityCandidate,
  type EntityKind,
  type EntityRef,
  type InteractionAction,
  type InteractionInput,
  type InteractionOption,
  type InteractionSubmission,
} from "@tcg/protocol";

type NativePayload = Record<string, unknown>;

export function buildOnePieceInteractionView(input: {
  actorId: string;
  seat: string;
  stateVersion: number;
  playerView: PlayerView;
}): EngineInteractionView {
  const actions: InteractionAction[] = [];

  const decisions = input.playerView.decisions.filter(
    (decision) => decision.actorId === input.seat,
  );
  for (const decision of decisions) {
    if (decision.kind === "chooseAction") {
      for (const step of decision.steps) {
        if (step.kind !== "chooseAction") continue;
        for (const candidate of step.actions) {
          actions.push({
            id: candidate.id,
            requestId: requestId(input.stateVersion, candidate.id),
            intent: intentForCommandType(candidate.commandType),
            text: { key: candidate.label },
            enabled: true,
            ...(candidate.source ? { source: toEntityRef(candidate.source) } : {}),
            inputs: inputsForActionCandidate(candidate),
          });
        }
      }
    } else {
      const step = decision.steps[0];
      if (!step) continue;
      actions.push({
        id:
          decision.submit.commandType === "resolvePrompt"
            ? "resolvePrompt"
            : decision.submit.commandType,
        requestId: requestId(input.stateVersion, decision.id),
        intent: intentForDecisionKind(decision.kind),
        text: { key: decision.title },
        enabled: true,
        inputs: inputsForStep(step),
      });
    }
  }

  return {
    protocolVersion: INTERACTION_PROTOCOL_VERSION,
    gameSlug: "one-piece",
    actorId: input.actorId,
    stateVersion: input.stateVersion,
    status: determineStatus(input.playerView.status, decisions),
    actions,
  };
}

export function onePieceSubmissionToPayload(submission: InteractionSubmission): {
  moveType: string;
  payload: NativePayload;
} {
  if (submission.actionId === "resolvePrompt" || submission.actionId === "judgeResolvePrompt") {
    return { moveType: submission.actionId, payload: { ...onePiecePromptResolution(submission) } };
  }

  return {
    moveType: commandTypeFromActionId(submission.actionId),
    payload: {
      ...payloadFromActionId(submission.actionId),
      ...payloadForActionSubmission(submission),
    },
  };
}

/** Local practice and server dispatch consume the same native prompt answer. */
function onePiecePromptResolution(submission: InteractionSubmission): PromptResolution {
  // Extract promptId from requestId format: one-piece:{stateVersion}:{promptId}
  const parts = submission.requestId.split(":");
  const promptId = parts.length >= 3 ? parts.slice(2).join(":") : "";

  const values = submission.values;
  const payload: PromptResolution = { promptId };
  const selectionFieldCount = [
    values.optionId !== undefined,
    values.selection !== undefined,
    values.cost !== undefined,
    values.order !== undefined,
    values.iterations !== undefined,
  ].filter(Boolean).length;
  if (selectionFieldCount > 1) {
    throw new Error("Only one of optionId, selection, cost, order, or iterations may be provided");
  }

  // Map generic interaction input keys to engine command fields. Prompt steps expose one
  // selection-like input at a time; malformed submissions are rejected above.
  if (values.optionId !== undefined) {
    const ids = stringSelectionValues(values.optionId);
    if (ids.length > 1) throw new Error("Choose a single prompt option");
    if (ids.length === 1) payload.optionId = ids[0];
  } else if (values.selection !== undefined) {
    if (typeof values.selection === "string") {
      payload.optionId = values.selection;
    } else if (Array.isArray(values.selection)) {
      payload.selectedIds = values.selection.filter((id): id is string => typeof id === "string");
    }
  } else if (values.cost !== undefined) {
    payload.selectedIds = stringSelectionValues(values.cost);
  } else if (values.order !== undefined) {
    payload.selectedIds = stringSelectionValues(values.order);
  }
  if (values.iterations !== undefined) {
    if (
      typeof values.iterations !== "number" ||
      !Number.isSafeInteger(values.iterations) ||
      values.iterations < 0
    )
      throw new Error("Loop iterations must be a nonnegative safe integer");
    payload.iterations = values.iterations;
  }
  if (values.confirm === true || values.confirm === false) {
    payload.confirm = values.confirm;
  }

  return payload;
}

function stringSelectionValues(value: InteractionSubmission["values"][string]): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.filter((id): id is string => typeof id === "string");
  return [];
}

function commandTypeFromActionId(actionId: string): string {
  const separatorIndex = actionId.indexOf(":");
  return separatorIndex === -1 ? actionId : actionId.slice(0, separatorIndex);
}

function payloadFromActionId(actionId: string): NativePayload {
  const [commandType, firstArgument] = actionId.split(":");
  switch (commandType) {
    case "chooseJoKenPo":
      return firstArgument ? { choice: firstArgument } : {};
    case "activateEffect":
      return { trigger: "activateMain" };
    case "chooseFirstPlayer":
      return firstArgument ? { firstPlayer: firstArgument } : {};
    default:
      return {};
  }
}

function payloadForActionSubmission(submission: InteractionSubmission): NativePayload {
  const values = submission.values;
  const payload: NativePayload = { ...values };

  for (const key of ["instanceId", "targetId", "attackerId", "sourceInstanceId"] as const) {
    const value = values[key];
    if (Array.isArray(value)) {
      const [selectedId] = value.filter((id): id is string => typeof id === "string");
      if (selectedId) payload[key] = selectedId;
    }
  }

  if (typeof values.slotIndex === "string") {
    const slotIndex = Number.parseInt(values.slotIndex, 10);
    if (Number.isInteger(slotIndex)) payload.slotIndex = slotIndex;
  } else if (Array.isArray(values.slotIndex)) {
    const [selectedSlot] = values.slotIndex.filter((id): id is string => typeof id === "string");
    const slotIndex = selectedSlot === undefined ? Number.NaN : Number.parseInt(selectedSlot, 10);
    if (Number.isInteger(slotIndex)) payload.slotIndex = slotIndex;
  }

  return payload;
}

function determineStatus(
  status: PlayerView["status"],
  decisions: readonly ProjectedDecision[],
): EngineInteractionView["status"] {
  if (status === "finished") return "game-over";
  if (decisions.some((decision) => decision.kind !== "chooseAction")) return "choosing";
  return decisions.length ? "ready" : "waiting";
}

function intentForCommandType(commandType: string): InteractionAction["intent"] {
  switch (commandType) {
    case "playCard":
      return "play-card";
    case "attachDon":
      return "resource-card";
    case "declareAttack":
      return "attack";
    case "activateEffect":
      return "activate";
    case "endTurn":
      return "pass";
    case "mulligan":
      return "mulligan";
    case "resolvePrompt":
    case "judgeResolvePrompt":
      return "choose-option";
    default:
      return "custom";
  }
}

function intentForDecisionKind(kind: ProjectedDecisionKind): InteractionAction["intent"] {
  switch (kind) {
    case "selectTargets":
    case "selectCards":
      return "choose-targets";
    case "chooseNumber":
    case "chooseOption":
      return "choose-option";
    case "payCost":
      return "choose-targets";
    case "orderItems":
      return "order-cards";
    case "confirm":
      return "choose-option";
    case "respond":
      return "choose-option";
    case "resolveStep":
      return "choose-option";
    default:
      return "custom";
  }
}

const VALID_ENTITY_KINDS: readonly EntityKind[] = [
  "card",
  "player",
  "zone",
  "resource",
  "die",
  "effect",
];

function toEntityKind(kind: string): EntityKind {
  return VALID_ENTITY_KINDS.find((candidate) => candidate === kind) ?? "card";
}

function toEntityRef(ref: ProjectedEntityCandidate["ref"]): EntityRef {
  return {
    kind: toEntityKind(ref.kind),
    instanceId: ref.id,
    ...(ref.ownerId ? { ownerId: ref.ownerId } : {}),
    ...(ref.zoneId ? { zoneId: ref.zoneId } : {}),
  };
}

function entityCandidateForRef(ref: ProjectedEntityCandidate["ref"]): EntityCandidate {
  return {
    entity: toEntityRef(ref),
    enabled: true,
  };
}

function inputsForActionCandidate(candidate: ProjectedActionCandidate): InteractionInput[] {
  const inputs: InteractionInput[] = [];

  switch (candidate.commandType) {
    case "playCard":
      if (candidate.source) {
        inputs.push(singleEntityInput("instanceId", "source", candidate.source, candidate.label));
      }
      if (candidate.slotChoices && candidate.slotChoices.length > 0) {
        inputs.push(slotChoiceInput(candidate.slotChoices));
      }
      break;
    case "attachDon":
      if (candidate.source) {
        inputs.push(singleEntityInput("targetId", "target", candidate.source, candidate.label));
      }
      break;
    case "declareAttack":
      if (candidate.source) {
        inputs.push(singleEntityInput("attackerId", "attacker", candidate.source, candidate.label));
      }
      if (candidate.targets && candidate.targets.length > 0) {
        inputs.push(
          entitySelectionInput("targetId", "defender", candidate.targets, "Choose attack target"),
        );
      }
      break;
    case "activateEffect":
      if (candidate.source) {
        inputs.push(
          singleEntityInput("sourceInstanceId", "source", candidate.source, candidate.label),
        );
      }
      break;
  }

  return inputs;
}

function singleEntityInput(
  id: string,
  role: Extract<InteractionInput, { kind: "entity-selection" }>["role"],
  ref: ProjectedEntityCandidate["ref"],
  label: string,
): InteractionInput {
  return entitySelectionInput(id, role, [ref], label);
}

function entitySelectionInput(
  id: string,
  role: Extract<InteractionInput, { kind: "entity-selection" }>["role"],
  refs: readonly ProjectedEntityCandidate["ref"][],
  label: string,
): InteractionInput {
  return {
    kind: "entity-selection",
    id,
    text: { key: label },
    required: true,
    role,
    entityKinds: ["card"],
    min: 1,
    max: 1,
    ordered: false,
    candidates: refs.map(entityCandidateForRef),
  };
}

function slotChoiceInput(slotChoices: readonly number[]): InteractionInput {
  return {
    kind: "option-selection",
    id: "slotIndex",
    text: { key: "Choose a slot" },
    required: true,
    min: 1,
    max: 1,
    options: slotChoices.map((slotIndex) => ({
      id: String(slotIndex),
      text: { key: `Slot ${slotIndex + 1}` },
      enabled: true,
    })),
  };
}

function promptCandidate(candidate: ProjectedEntityCandidate): EntityCandidate {
  return {
    entity: toEntityRef(candidate.ref),
    text: { key: candidate.label },
    enabled: candidate.legal,
  };
}

function inputsForStep(step: ProjectedDecisionStep): InteractionInput[] {
  switch (step.kind) {
    case "chooseNumber":
      return [
        {
          kind: "number",
          id: "iterations",
          text: { key: step.label },
          required: true,
          min: step.min,
          max: step.max,
          step: 1,
        },
      ];
    // Native confirmations use option IDs such as "activate" / "skip" or
    // "play" / "skip". Keep the engine's exact labels and available choices.
    case "confirm":
    case "chooseOption": {
      const options: InteractionOption[] = step.options.map((option) => ({
        id: option.id,
        text: { key: option.label },
        enabled: option.enabled !== false,
      }));
      if (options.length === 0) return [];
      const min = step.kind === "confirm" ? 1 : step.min;
      const max = step.kind === "confirm" ? 1 : step.max;
      return [
        {
          kind: "option-selection",
          id: max === 1 ? "optionId" : "selection",
          text: { key: step.label },
          required: min > 0,
          min,
          max,
          options,
        },
      ];
    }
    case "selectEntity": {
      const candidates = step.candidates.map(promptCandidate);
      return [
        {
          kind: "entity-selection",
          id: "selection",
          text: { key: step.label },
          required: step.min > 0,
          role: step.role === "target" ? "target" : "source",
          entityKinds: step.entityKinds.map(toEntityKind),
          min: step.min,
          max: step.max,
          ordered: false,
          candidates,
        },
      ];
    }
    case "payCost": {
      const candidates = step.candidates.map(promptCandidate);
      return [
        {
          kind: "entity-selection",
          id: "cost",
          text: { key: step.label },
          required: step.min > 0,
          role: "cost",
          entityKinds: step.entityKinds.map(toEntityKind),
          min: step.min,
          max: step.max,
          ordered: false,
          candidates,
        },
      ];
    }
    case "orderItems": {
      const candidates = step.candidates.map(promptCandidate);
      return [
        {
          kind: "ordering",
          id: "order",
          text: { key: step.label },
          required: step.min > 0,
          entityKind: "card",
          min: step.min,
          max: step.max,
          candidates,
        },
      ];
    }
    case "chooseAction":
      return [];
    default:
      return [];
  }
}

function requestId(stateVersion: number, id: string): string {
  return `one-piece:${stateVersion}:${id}`;
}

/** Resolve a control against the viewer's projected choices. Labels can be
 * translated, so they cannot identify a card command or a setup choice. */
export function onePieceActionForControl(
  view: EngineInteractionView,
  seat: MatchSeat,
  descriptor: LegalCommandDescriptor,
): InteractionAction | undefined {
  // Hosted actor IDs need not be the same as engine seat IDs.
  if (descriptor.seat !== seat) return undefined;
  const choice =
    descriptor.type === "chooseJoKenPo"
      ? descriptor.options?.[0]?.value
      : descriptor.type === "chooseFirstPlayer"
        ? descriptor.targetIds?.[0]
        : undefined;
  if ((descriptor.type === "chooseJoKenPo" || descriptor.type === "chooseFirstPlayer") && !choice)
    return undefined;
  return view.actions.find(
    (action) =>
      action.enabled &&
      commandTypeFromActionId(action.id) === descriptor.type &&
      action.source?.instanceId === descriptor.sourceId &&
      (choice === undefined || action.id === `${descriptor.type}:${choice}`),
  );
}

/** Translate player inputs only. Judge authority is outside the player surface. */
export function buildOnePiecePlayerCommand(
  moveType: string,
  seat: MatchSeat,
  payload: Record<string, unknown>,
): GameCommand | null {
  switch (moveType) {
    case "chooseJoKenPo":
      if (
        payload.choice !== "rock" &&
        payload.choice !== "paper" &&
        payload.choice !== "scissors"
      ) {
        return null;
      }
      return { type: "chooseJoKenPo", seat, choice: payload.choice };
    case "chooseFirstPlayer":
      if (payload.firstPlayer !== "south" && payload.firstPlayer !== "north") {
        return null;
      }
      return { type: "chooseFirstPlayer", seat, firstPlayer: payload.firstPlayer };
    case "mulligan":
      return { type: "mulligan", seat };
    case "keepHand":
      return { type: "keepHand", seat };
    case "startGame":
      return { type: "startGame", seat };
    case "endTurn":
      return { type: "endTurn", seat };
    case "concede":
      return { type: "concede", seat };
    case "playCard":
      return {
        type: "playCard",
        seat,
        instanceId: typeof payload.instanceId === "string" ? payload.instanceId : "",
        slotIndex: typeof payload.slotIndex === "number" ? payload.slotIndex : undefined,
      };
    case "attachDon":
      return {
        type: "attachDon",
        seat,
        targetId: typeof payload.targetId === "string" ? payload.targetId : "",
        amount: typeof payload.amount === "number" ? payload.amount : undefined,
      };
    case "declareAttack":
      return {
        type: "declareAttack",
        seat,
        attackerId: typeof payload.attackerId === "string" ? payload.attackerId : "",
        targetId: typeof payload.targetId === "string" ? payload.targetId : "",
      };
    case "activateEffect":
      return {
        type: "activateEffect",
        seat,
        sourceInstanceId:
          typeof payload.sourceInstanceId === "string" ? payload.sourceInstanceId : "",
        trigger:
          payload.trigger === "activateMain" || payload.trigger === "main"
            ? payload.trigger
            : "main",
        trashHandIds: Array.isArray(payload.trashHandIds)
          ? payload.trashHandIds.filter((id): id is string => typeof id === "string")
          : undefined,
      };
    case "resolvePrompt":
      return {
        type: "resolvePrompt",
        seat,
        promptId: typeof payload.promptId === "string" ? payload.promptId : "",
        optionId: typeof payload.optionId === "string" ? payload.optionId : undefined,
        selectedIds: Array.isArray(payload.selectedIds)
          ? payload.selectedIds.filter((id): id is string => typeof id === "string")
          : undefined,
        confirm: typeof payload.confirm === "boolean" ? payload.confirm : undefined,
        iterations: typeof payload.iterations === "number" ? payload.iterations : undefined,
      };
    default:
      return null;
  }
}
