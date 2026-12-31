import { previewGrandArchiveGlimpseInteraction } from "./glimpse-interaction-preview.ts";
import {
  GRAND_ARCHIVE_DELEGATED_PAYMENT_ACTION_ID,
  previewGrandArchiveDelegatedPaymentInteraction,
} from "./delegated-attack-payment-preview.ts";
import {
  GRAND_ARCHIVE_ATTACK_ACTION_ID,
  previewGrandArchiveAttackInteraction,
} from "./attack-interaction-preview.ts";
import {
  grandArchivePaymentInputs,
  memorySources,
  readGrandArchivePaymentDraft,
} from "./ability-payment-preview.ts";
import {
  INTERACTION_PROTOCOL_VERSION,
  isEntityAllocationComplete,
  InteractionPreviewRequest,
  type EntityCandidate,
  type EngineInteractionView,
  type InteractionAction,
  type InteractionInput,
  type InteractionPreviewResult,
  type InteractionSubmissionValue,
} from "@tcg/protocol";
import {
  previewGrandArchiveStarcalling,
  type GrandArchiveStarcallingPreview,
  previewGrandArchiveTriggerAnnouncement,
  listGrandArchiveAbilityActivationOrigins,
  listGrandArchiveCardActivationOrigins,
  listGrandArchiveMaterializationOrigins,
  previewGrandArchiveMaterialization,
  previewGrandArchiveEffectMaterialization,
  type GrandArchiveEffectMaterializationPreview,
  type GrandArchiveMaterializationPreview,
  previewGrandArchiveCardActivation,
  previewGrandArchiveEffectActivation,
  type GrandArchiveEffectActivationPreview,
  type GrandArchiveCardActivationPreview,
  previewGrandArchiveAbilityActivation,
  type GrandArchiveCommand,
  type GrandArchiveAttackPaymentPreview,
  type GrandArchiveDelegatedAttackPaymentPreview,
  type GrandArchiveAbilityActivationPreview,
  projectGrandArchiveViewerState,
  type GrandArchiveMatchRuntime,
  type GrandArchiveTriggerAnnouncement,
  type GrandArchiveTriggerAnnouncementPreview,
} from "@tcg/grand-archive-engine/simulator";
import {
  grandArchiveObjectId,
  grandArchivePlayerId,
  grandArchiveTargetId,
} from "@tcg/grand-archive-engine/runtime";

type AbilityCommand = Extract<GrandArchiveCommand, { move: "activate-ability" }>;
type ReadyPreview = Extract<
  | GrandArchiveStarcallingPreview
  | GrandArchiveDelegatedAttackPaymentPreview
  | GrandArchiveAttackPaymentPreview
  | GrandArchiveTriggerAnnouncementPreview
  | GrandArchiveAbilityActivationPreview
  | GrandArchiveCardActivationPreview
  | GrandArchiveMaterializationPreview
  | GrandArchiveEffectMaterializationPreview
  | GrandArchiveEffectActivationPreview,
  { status: "ready" }
>;

export function grandArchiveCardActionId(
  command: Extract<GrandArchiveCommand, { move: "activate-card" }>,
): string {
  return `grand-archive:card:${command.cardId}${command.activationMethod ? `:${command.activationMethod}` : ""}`;
}

export function grandArchiveMaterializationActionId(
  command: Extract<GrandArchiveCommand, { move: "materialize" }>,
): string {
  return `grand-archive:materialize:${command.cardId}`;
}

export function grandArchiveAbilityActionId(command: AbilityCommand): string {
  return `grand-archive:ability:${JSON.stringify([command.sourceId ?? null, command.masteryName ?? null, command.abilityId])}`;
}
export interface GrandArchiveInteractionPreview {
  readonly result: InteractionPreviewResult;
  readonly command?: ReadyPreview["command"];
}

export const GRAND_ARCHIVE_PREVIEW_REQUEST_PREFIX = "grand-archive:preview:";

/** No draft is retained: every request and final submission is recomputed against current state. */
export function previewGrandArchiveInteraction(
  runtime: GrandArchiveMatchRuntime,
  actorId: string,
  request: InteractionPreviewRequest,
): GrandArchiveInteractionPreview {
  const stateVersion = runtime.state.stateVersion;
  const unavailable = (message: string): GrandArchiveInteractionPreview => ({
    result: { status: "unavailable", stateVersion, message },
  });
  const parsed = InteractionPreviewRequest.safeParse(request);
  if (!parsed.success) return unavailable("Invalid interaction preview request.");
  if (request.stateVersion !== stateVersion)
    return unavailable("The match changed; refresh the declaration.");
  if (request.actionId === GRAND_ARCHIVE_ATTACK_ACTION_ID)
    return previewGrandArchiveAttackInteraction(runtime, actorId, request);
  if (request.actionId === GRAND_ARCHIVE_DELEGATED_PAYMENT_ACTION_ID)
    return previewGrandArchiveDelegatedPaymentInteraction(runtime, actorId, request);
  if (
    runtime.state.decision?.kind === "resolve-glimpse" &&
    request.actionId === `grand-archive:decision:${runtime.state.decision.id}`
  )
    return previewGrandArchiveGlimpseInteraction(runtime, actorId, request);
  const modeCounts = request.values.modes;
  if (modeCounts && typeof modeCounts === "object" && !Array.isArray(modeCounts)) {
    // Resolve variable-dependent eligibility and bounds before expanding counts.
    const { modes: _modes, ...prefixValues } = request.values;
    const prefix = previewGrandArchiveInteraction(runtime, actorId, {
      ...request,
      values: prefixValues,
    });
    if (prefix.result.status === "unavailable") return prefix;
    const input = prefix.result.action.inputs.find((input) => input.id === "modes");
    if (!input || input.kind !== "entity-allocation") return prefix;
    if (!isEntityAllocationComplete(input, modeCounts))
      return {
        result: {
          ...prefix.result,
          status: "invalid",
          message: "Choose legal mode counts.",
          values: { ...prefix.result.values, modes: modeCounts },
        },
      };
    const modes = input.candidates.flatMap((candidate) => {
      const count = modeCounts[candidate.entity.instanceId];
      return typeof count === "number"
        ? Array.from({ length: count }, () => candidate.entity.instanceId)
        : [];
    });
    return previewGrandArchiveInteraction(runtime, actorId, {
      ...request,
      values: { ...request.values, modes },
    });
  }
  const decision = runtime.state.decision;
  const starcallCardId =
    decision?.kind === "resolve-glimpse" && decision.playerId === actorId
      ? decision.cardIds.find(
          (id) => request.actionId === `grand-archive:starcall:${decision.id}:${id}`,
        )
      : undefined;
  const effectMaterialization =
    decision?.kind === "announce-effect-materialization" &&
    decision.playerId === actorId &&
    request.actionId === `grand-archive:decision:${decision.id}`
      ? decision
      : undefined;
  const effectActivation =
    decision?.kind === "announce-effect-activation" &&
    decision.playerId === actorId &&
    request.actionId === `grand-archive:decision:${decision.id}`
      ? decision
      : undefined;
  const abilityOrigin = request.actionId.startsWith("grand-archive:ability:")
    ? listGrandArchiveAbilityActivationOrigins(
        runtime.program,
        runtime.state,
        grandArchivePlayerId(actorId),
      ).find((entry) => grandArchiveAbilityActionId(entry.command) === request.actionId)
    : undefined;
  const cardOrigin = request.actionId.startsWith("grand-archive:card:")
    ? listGrandArchiveCardActivationOrigins(
        runtime.program,
        runtime.state,
        grandArchivePlayerId(actorId),
      ).find((entry) => grandArchiveCardActionId(entry.command) === request.actionId)
    : undefined;
  const materializationOrigin = request.actionId.startsWith("grand-archive:materialize:")
    ? listGrandArchiveMaterializationOrigins(
        runtime.program,
        runtime.state,
        grandArchivePlayerId(actorId),
      ).find((entry) => grandArchiveMaterializationActionId(entry.command) === request.actionId)
    : undefined;
  const origin = abilityOrigin ?? cardOrigin ?? materializationOrigin;
  const activationCommand =
    cardOrigin?.command ??
    (starcallCardId ? { move: "activate-card" as const, cardId: starcallCardId } : undefined) ??
    (effectActivation
      ? { move: "activate-card" as const, cardId: effectActivation.cardId }
      : undefined);
  if (
    !origin &&
    !starcallCardId &&
    !effectMaterialization &&
    !effectActivation &&
    (decision?.kind !== "announce-triggered-ability" ||
      decision.playerId !== actorId ||
      request.actionId !== `grand-archive:decision:${decision.id}`)
  ) {
    return unavailable("This player has no matching trigger announcement.");
  }

  const variables: Partial<Record<"X" | "Y" | "Z", number>> = {};
  const targets: Record<string, ReturnType<typeof grandArchiveTargetId>[]> = {};
  const payer = { runtime, actorId };
  let printedMemory: ReturnType<typeof memorySources> | undefined;
  let confirmedMemoryAmount: number | undefined;
  let materialize: boolean | undefined;
  let activate: boolean | undefined;
  let modeIds: string[] | undefined;
  let prepareSelection: number[] | undefined;
  let revealForImbue: boolean | undefined;
  let imbuePayment: Extract<GrandArchiveCommand, { move: "activate-card" }>["reservePayment"];
  const preparePrefix = `${request.actionId}:prepare:`;
  let attackAttackerId: ReturnType<typeof grandArchiveObjectId> | undefined;
  for (const [id, value] of Object.entries(request.values)) {
    if (starcallCardId && (id === "glimpse-bottom" || id.startsWith("glimpse-load:"))) continue;
    if (id === "effect-activation" && effectActivation) {
      if (typeof value !== "boolean") return unavailable("Choose whether to activate.");
      activate = value;
      continue;
    }
    if (id === "effect-materialization" && effectMaterialization) {
      if (typeof value !== "boolean") return unavailable("Choose whether to materialize.");
      materialize = value;
      continue;
    }
    if (id === "payment:floating-memory" || id === "payment:memory-sources") {
      if (printedMemory) return unavailable("Use only the current memory payment selection.");
      if (
        (!materializationOrigin && !activationCommand && !effectMaterialization) ||
        !Array.isArray(value) ||
        value.some((id) => !id.trim())
      )
        return unavailable(
          "Memory sources require a card activation or materialization selection.",
        );
      printedMemory =
        id === "payment:floating-memory"
          ? { floatingMemoryCardIds: value.map(grandArchiveObjectId) }
          : memorySources(value, payer);
      continue;
    }
    if (id === "payment:memory") {
      if (
        (!materializationOrigin && !activationCommand && !effectMaterialization) ||
        !Array.isArray(value) ||
        value.length !== 1 ||
        !/^[1-9]\d*$/.test(value[0]!) ||
        !Number.isSafeInteger(Number(value[0]))
      )
        return unavailable("Confirm the random memory amount.");
      confirmedMemoryAmount = Number(value[0]);
      continue;
    }
    if (id === "payment:kindle" && !activationCommand)
      return unavailable("Only a card activation can use Kindle.");
    if (id === "payment:brew" && cardOrigin?.command.activationMethod !== "brew")
      return unavailable("Only a Brew activation can select ingredients.");
    if (id === "imbue" && activationCommand) {
      if (typeof value !== "boolean") return unavailable("Choose whether to reveal for Imbue.");
      revealForImbue = value;
    } else if (id === "imbue-payment" && activationCommand) {
      try {
        imbuePayment = readGrandArchivePaymentDraft({ "payment:reserve:0": value }).reservePayment;
      } catch (error) {
        if (error instanceof Error && error.constructor === Error)
          return unavailable(error.message);
        throw error;
      }
    } else if (id === "prepare" && activationCommand) {
      if (
        !Array.isArray(value) ||
        value.some(
          (id) =>
            !id.startsWith(preparePrefix) ||
            !/^(0|[1-9]\d*)$/.test(id.slice(preparePrefix.length)) ||
            !Number.isSafeInteger(Number(id.slice(preparePrefix.length))),
        )
      )
        return unavailable("Prepare choices must be active ability indexes.");
      prepareSelection = value.map((id) => Number(id.slice(preparePrefix.length)));
    } else if (id === "attack-unit" && activationCommand) {
      if (!Array.isArray(value) || value.length > 1 || value.some((id) => !id.trim()))
        return unavailable("Choose one attack unit.");
      if (value[0] !== undefined) attackAttackerId = grandArchiveObjectId(value[0]);
    } else if (id === "modes") {
      if (!Array.isArray(value)) return unavailable("Modes must be a list of identifiers.");
      modeIds = value;
    } else if (id.startsWith("variable:")) {
      const symbol = id.slice("variable:".length);
      if ((symbol !== "X" && symbol !== "Y" && symbol !== "Z") || typeof value !== "number")
        return unavailable("Invalid chosen variable.");
      variables[symbol] = value;
    } else if (id.startsWith("target:")) {
      if (!Array.isArray(value) || value.some((id) => !id.trim()))
        return unavailable("Targets must be a list of identifiers.");
      targets[id.slice("target:".length)] = value.map(grandArchiveTargetId);
    } else if (
      !(
        (origin || starcallCardId || effectMaterialization || effectActivation) &&
        id.startsWith("payment:")
      )
    )
      return unavailable("Unknown declaration input.");
  }
  if (
    revealForImbue === true &&
    Object.keys(request.values).some((id) => id.startsWith("payment:reserve:"))
  )
    return unavailable("Imbue reserve sources must be declared in the Imbue choice.");
  const draft: GrandArchiveTriggerAnnouncement = {
    variables,
    targets,
    ...(modeIds ? { modeIds } : {}),
  };
  let preview:
    | GrandArchiveStarcallingPreview
    | GrandArchiveTriggerAnnouncementPreview
    | GrandArchiveAbilityActivationPreview
    | GrandArchiveCardActivationPreview
    | GrandArchiveMaterializationPreview
    | GrandArchiveEffectMaterializationPreview
    | GrandArchiveEffectActivationPreview;
  try {
    if (origin?.command.move === "activate-ability") {
      preview = previewGrandArchiveAbilityActivation(runtime.program, runtime.state, {
        playerId: grandArchivePlayerId(actorId),
        expectedStateVersion: stateVersion,
        command: {
          ...origin.command,
          ...draft,
          ...readGrandArchivePaymentDraft(request.values, payer),
        },
      });
    } else if (activationCommand) {
      const paymentValues = Object.fromEntries(
        Object.entries(request.values).filter(
          ([id]) =>
            id !== "payment:floating-memory" &&
            id !== "payment:memory-sources" &&
            id !== "payment:memory",
        ),
      );
      const command = {
        ...activationCommand,
        ...draft,
        ...(attackAttackerId ? { attackAttackerId } : {}),
        ...(revealForImbue !== undefined ? { revealForImbue } : {}),
        ...readGrandArchivePaymentDraft(paymentValues, payer),
        ...printedMemory,
        ...(revealForImbue && imbuePayment !== undefined ? { reservePayment: imbuePayment } : {}),
      };
      const common = {
        playerId: grandArchivePlayerId(actorId),
        expectedStateVersion: stateVersion,
        ...(prepareSelection !== undefined ? { prepareSelection } : {}),
        ...(confirmedMemoryAmount !== undefined ? { confirmedMemoryAmount } : {}),
      };
      preview =
        starcallCardId && decision?.kind === "resolve-glimpse"
          ? previewGrandArchiveStarcalling(runtime.program, runtime.state, {
              ...common,
              decisionId: decision.id,
              cardId: starcallCardId,
              draft: command,
              bottom: Array.isArray(request.values["glimpse-bottom"])
                ? request.values["glimpse-bottom"].map(grandArchiveObjectId)
                : [],
              loads: Object.entries(request.values).flatMap(([id, value]) =>
                id.startsWith("glimpse-load:") && Array.isArray(value) && value.length === 1
                  ? [
                      {
                        cardId: grandArchiveObjectId(id.slice("glimpse-load:".length)),
                        weaponId: grandArchiveObjectId(value[0]!),
                      },
                    ]
                  : [],
              ),
            })
          : effectActivation
            ? previewGrandArchiveEffectActivation(runtime.program, runtime.state, {
                ...common,
                decisionId: effectActivation.id,
                draft: command,
                ...(activate !== undefined ? { activate } : {}),
              })
            : previewGrandArchiveCardActivation(runtime.program, runtime.state, {
                ...common,
                command,
              });
    } else if (origin?.command.move === "materialize") {
      const paymentValues = Object.fromEntries(
        Object.entries(request.values).filter(
          ([id]) =>
            id !== "payment:floating-memory" &&
            id !== "payment:memory-sources" &&
            id !== "payment:memory",
        ),
      );
      preview = previewGrandArchiveMaterialization(runtime.program, runtime.state, {
        playerId: grandArchivePlayerId(actorId),
        expectedStateVersion: stateVersion,
        command: {
          ...origin.command,
          ...draft,
          ...readGrandArchivePaymentDraft(paymentValues, payer),
          ...printedMemory,
        },
        ...(confirmedMemoryAmount !== undefined ? { confirmedMemoryAmount } : {}),
      });
    } else if (effectMaterialization) {
      const paymentValues = Object.fromEntries(
        Object.entries(request.values).filter(
          ([id]) =>
            id.startsWith("payment:") &&
            id !== "payment:floating-memory" &&
            id !== "payment:memory-sources" &&
            id !== "payment:memory",
        ),
      );
      preview = previewGrandArchiveEffectMaterialization(runtime.program, runtime.state, {
        playerId: grandArchivePlayerId(actorId),
        expectedStateVersion: stateVersion,
        decisionId: effectMaterialization.id,
        draft: {
          ...draft,
          ...readGrandArchivePaymentDraft(paymentValues, payer),
          ...printedMemory,
        },
        ...(materialize !== undefined ? { materialize } : {}),
        ...(confirmedMemoryAmount !== undefined ? { confirmedMemoryAmount } : {}),
      });
    } else {
      if (decision?.kind !== "announce-triggered-ability")
        return unavailable("No matching trigger announcement.");
      preview = previewGrandArchiveTriggerAnnouncement(runtime.program, runtime.state, {
        playerId: grandArchivePlayerId(actorId),
        decisionId: decision.id,
        expectedStateVersion: stateVersion,
        draft,
      });
    }
  } catch (error) {
    if (error instanceof Error && error.constructor === Error) return unavailable(error.message);
    throw error;
  }
  if (preview.status === "unavailable") return unavailable(preview.message);

  // Never enrich native candidate identities from full match objects. The viewer projection
  // owns identity/face authorization, including private zones and face-down objects.
  const viewer = projectGrandArchiveViewerState(
    runtime.program,
    runtime.state,
    grandArchivePlayerId(actorId),
  );
  const candidates = new Map<string, EntityCandidate>();
  for (const player of viewer.players) {
    candidates.set(player.id, {
      entity: { kind: "player", instanceId: player.id, ownerId: player.id },
      text: { key: player.name },
      enabled: true,
    });
    for (const zone of Object.values(player.zones)) {
      for (const object of zone.visibility === "visible" ? zone.objects : zone.revealedObjects) {
        candidates.set(object.id, {
          entity: {
            kind: "card",
            instanceId: object.id,
            definitionId: object.activeDefinitionId ?? object.definitionId,
            ownerId: object.ownerId,
            zoneId: object.zone,
          },
          text: { key: object.name },
          enabled: true,
        });
      }
    }
  }
  for (const item of viewer.stack) {
    candidates.set(item.id, {
      entity: { kind: "effect", instanceId: item.id },
      text: { key: item.presentation?.name ?? "Stack item" },
      enabled: true,
    });
  }

  const inputs: InteractionInput[] = [];
  const values: Record<string, InteractionSubmissionValue> = {};
  let message = "message" in preview ? preview.message : undefined;
  let invalidMemoryConfirmation = false;
  for (const step of preview.steps) {
    if ("error" in step && step.error) message = step.error;
    if (step.value !== undefined)
      values[step.id] =
        typeof step.value === "number" || typeof step.value === "boolean"
          ? step.value
          : step.kind === "prepare"
            ? step.value.map((id) => `${preparePrefix}${id}`)
            : [...step.value];
    if (step.kind === "imbue") {
      inputs.push({
        id: step.id,
        kind: "boolean",
        required: true,
        text: { key: "Reveal reserved hand cards for Imbue?" },
        trueText: { key: "Reveal" },
        falseText: { key: "Keep hidden" },
      });
    } else if (step.kind === "imbue-payment") {
      const payment = grandArchivePaymentInputs(
        [
          {
            id: step.id,
            kind: "reserve-payment",
            startIndex: 0,
            amount: 0,
            candidates: step.candidates,
            status: step.status,
          },
        ],
        candidates,
      )[0];
      if (!payment || payment.kind !== "option-selection")
        return unavailable("Imbue payment form unavailable.");
      inputs.push({
        ...payment,
        required: false,
        text: { key: "Choose reserve sources. Reserved hand cards will be revealed for Imbue." },
        min: 0,
        max: step.candidates.length,
      });
    } else if (step.kind === "effect-activation") {
      inputs.push({
        id: step.id,
        kind: "boolean",
        required: true,
        text: { key: "Activate the selected card?" },
        trueText: { key: "Activate" },
        falseText: { key: "Decline" },
      });
    } else if (step.kind === "effect-materialization") {
      inputs.push({
        id: step.id,
        kind: "boolean",
        required: true,
        text: { key: "Materialize the selected card?" },
        trueText: { key: "Materialize" },
        falseText: { key: "Decline" },
      });
    } else if (step.kind === "number") {
      inputs.push({
        id: step.id,
        kind: "number",
        text: { key: `Choose ${step.symbol}.` },
        required: true,
        min: step.minimum,
        ...(step.maximum !== undefined ? { max: step.maximum } : {}),
        step: 1,
      });
    } else if (step.kind === "prepare") {
      inputs.push({
        id: step.id,
        kind: "ordering",
        text: { key: "Choose Prepare costs in payment order, or skip." },
        required: false,
        min: 0,
        max: step.options.length,
        entityKind: "resource",
        candidates: step.options.map((option) => ({
          entity: { kind: "resource", instanceId: `${preparePrefix}${option.id}` },
          text: { key: option.text },
          enabled: true,
        })),
      });
    } else if (step.kind === "modes") {
      if (!step.options.length)
        return unavailable("This mode declaration has no selectable options.");
      if (step.allowRepeated && (step.maximum === undefined || step.maximum > 1)) {
        const maximum = step.maximum ?? Number.MAX_SAFE_INTEGER;
        inputs.push({
          id: step.id,
          kind: "entity-allocation",
          role: "target",
          text: { key: "Choose how many times to select each mode." },
          required: step.minimum > 0,
          entityKinds: ["resource"],
          totalMin: step.minimum,
          totalMax: maximum,
          candidates: step.options.map((option) => ({
            entity: { kind: "resource", instanceId: option.id },
            text: { key: option.text },
            enabled: true,
            min: 0,
            max: maximum,
          })),
        });
        if (step.value !== undefined) {
          const counts: Record<string, number> = {};
          for (const id of step.value) counts[id] = (counts[id] ?? 0) + 1;
          values[step.id] = counts;
        }
        continue;
      }

      const maximum = Math.min(step.maximum ?? step.options.length, step.options.length);
      if (step.minimum > maximum)
        return unavailable("This mode declaration has too few eligible options.");
      inputs.push({
        id: step.id,
        kind: "option-selection",
        text: { key: "Choose modes." },
        required: step.minimum > 0,
        min: step.minimum,
        max: maximum,
        options: step.options.map((option) => ({
          id: option.id,
          text: { key: option.text },
          enabled: true,
        })),
      });
    } else {
      if (step.allowRepeated && (step.maximum === undefined || step.maximum > 1))
        return unavailable("Repeated target declarations need a repeated-choice form.");
      const eligible: EntityCandidate[] = [];
      for (const id of step.candidateIds) {
        const candidate = candidates.get(id);
        if (!candidate)
          return unavailable("This declaration requires a private selection context.");
        eligible.push(candidate);
      }
      const maximum = Math.min(step.maximum ?? eligible.length, eligible.length);
      inputs.push({
        id: step.id,
        kind: "entity-selection",
        role: step.kind === "attack-unit" ? "cost" : "target",
        text: {
          key:
            step.kind === "attack-unit"
              ? "Choose a unit to perform this attack."
              : `Choose ${step.binding.replaceAll("-", " ")}.`,
        },
        required: step.minimum > 0,
        min: step.minimum,
        max: maximum,
        ordered: step.ordered,
        entityKinds: eligible.length
          ? [...new Set(eligible.map((candidate) => candidate.entity.kind))]
          : ["card"],
        candidates: eligible,
      });
    }
  }
  if ("paymentSteps" in preview) {
    try {
      inputs.push(...grandArchivePaymentInputs(preview.paymentSteps, candidates));
    } catch (error) {
      if (error instanceof Error && error.constructor === Error) return unavailable(error.message);
      throw error;
    }
    for (const step of preview.paymentSteps) {
      const value = request.values[step.id];
      if (step.kind === "memory-cost" && value !== undefined) {
        const randomOnly = step.candidateIds.length === 0 && step.amount > 0;
        if (
          randomOnly
            ? !Array.isArray(value) || value.length !== 1 || value[0] !== `random:${step.amount}`
            : Array.isArray(value) && value.some((id) => id.startsWith("random:"))
        ) {
          invalidMemoryConfirmation = true;
          message = "The memory payment changed; confirm the current payment amount.";
        }
      }
      if (value !== undefined) values[step.id] = value;
    }
  }
  const activeIds = new Set(inputs.map((input) => input.id));
  const ignoredInputIds = [
    ...new Set([
      ...preview.ignoredInputIds,
      ...Object.keys(request.values).filter((id) => !activeIds.has(id)),
    ]),
  ];
  const originSourceId =
    origin?.command.move === "activate-card" || origin?.command.move === "materialize"
      ? origin.command.cardId
      : origin?.command.sourceId;
  const originSource = originSourceId ? candidates.get(originSourceId)?.entity : undefined;
  const action: InteractionAction = {
    id: request.actionId,
    requestId: `${GRAND_ARCHIVE_PREVIEW_REQUEST_PREFIX}${stateVersion}:${origin ? request.actionId : decision!.id}`,
    intent:
      origin?.command.move === "materialize"
        ? "move-card"
        : origin?.command.move === "activate-card"
          ? "play-card"
          : origin
            ? "activate"
            : "choose-targets",
    text: {
      key:
        origin?.label ??
        (starcallCardId ? "Starcall selected card" : undefined) ??
        (effectMaterialization
          ? "Materialize selected card"
          : effectActivation
            ? "Activate selected card"
            : "Announce triggered ability"),
    },
    ...(originSource ? { source: originSource } : {}),
    enabled: true,
    requiresPreview: true,
    inputs,
  };
  return {
    result: {
      status: invalidMemoryConfirmation ? "invalid" : preview.status,
      stateVersion,
      action,
      values,
      ignoredInputIds,
      ...(message ? { message } : {}),
    },
    ...(preview.status === "ready" && !invalidMemoryConfirmation
      ? { command: preview.command }
      : {}),
  };
}

export function grandArchivePreviewView(
  actorId: string,
  result: Exclude<InteractionPreviewResult, { status: "unavailable" }>,
): EngineInteractionView {
  return {
    protocolVersion: INTERACTION_PROTOCOL_VERSION,
    gameSlug: "grand-archive" as const,
    actorId,
    stateVersion: result.stateVersion,
    status: "choosing" as const,
    actions: [result.action],
  };
}
