import {
  type EntityCandidate,
  type InteractionInput,
  type InteractionPreviewRequest,
  type InteractionSubmissionValue,
  validateInteractionSubmission,
  buildInteractionSubmission,
} from "@tcg/protocol";
import {
  listGrandArchiveStarcallingOrigins,
  listGrandArchiveAethercallingOptions,
  type GrandArchiveMatchRuntime,
} from "@tcg/grand-archive-engine/simulator";
import {
  grandArchivePlayerId,
  grandArchiveObjectId,
  grandArchiveObjectFace,
} from "@tcg/grand-archive-engine/runtime";
import {
  GRAND_ARCHIVE_PREVIEW_REQUEST_PREFIX,
  grandArchivePreviewView,
  previewGrandArchiveInteraction,
  type GrandArchiveInteractionPreview,
} from "./interaction-preview.ts";

/** Glimpse choices come from the pending decision, never a bounded list of bot answers. */
export function previewGrandArchiveGlimpseInteraction(
  runtime: GrandArchiveMatchRuntime,
  actorId: string,
  request: InteractionPreviewRequest,
): GrandArchiveInteractionPreview {
  const state = runtime.state,
    decision = state.decision,
    playerId = grandArchivePlayerId(actorId);
  const unavailable = (message: string): GrandArchiveInteractionPreview => ({
    result: { status: "unavailable", stateVersion: state.stateVersion, message },
  });
  if (
    decision?.kind !== "resolve-glimpse" ||
    decision.playerId !== playerId ||
    request.stateVersion !== state.stateVersion ||
    state.resolution?.stackItemId !== decision.stackItemId ||
    !state.resolution.pendingGlimpse ||
    request.actionId !== `grand-archive:decision:${decision.id}`
  )
    return unavailable("This player has no pending Glimpse.");
  const origins = listGrandArchiveStarcallingOrigins(runtime.program, state, playerId);
  const loadOptions = listGrandArchiveAethercallingOptions(runtime.program, state, playerId);
  const inputs: InteractionInput[] = [];
  const values: Record<string, InteractionSubmissionValue> = {};
  // The pending Glimpse authorizes these private faces for this chooser only.
  const allowed = new Set([...decision.cardIds, ...loadOptions.map((load) => load.weaponId)]);
  const candidate = (id: string): EntityCandidate => {
    const object = state.objects[grandArchiveObjectId(id)];
    if (!object || !allowed.has(object.id)) throw new Error("Card is outside the current Glimpse.");
    return {
      entity: {
        kind: "card",
        instanceId: object.id,
        definitionId: object.definitionId,
        ownerId: object.ownerId,
        zoneId: object.zone,
      },
      text: { key: grandArchiveObjectFace(runtime.program, object).name },
      enabled: true,
    };
  };
  const result = (
    status: "incomplete" | "invalid" | "ready",
    message?: string,
  ): GrandArchiveInteractionPreview => ({
    result: {
      status,
      stateVersion: state.stateVersion,
      action: {
        id: request.actionId,
        requestId: `${GRAND_ARCHIVE_PREVIEW_REQUEST_PREFIX}${state.stateVersion}:${decision.id}`,
        intent: "choose-option",
        text: { key: "Resolve Glimpse" },
        enabled: true,
        requiresPreview: true,
        inputs,
      },
      values,
      ignoredInputIds: Object.keys(request.values).filter(
        (id) => !inputs.some((input) => input.id === id),
      ),
      ...(message ? { message } : {}),
    },
  });
  inputs.push({
    id: "glimpse-action",
    kind: "option-selection",
    required: true,
    min: 1,
    max: 1,
    implicit: origins.length === 0,
    text: { key: "Choose how to use the viewed cards" },
    options: [
      { id: "reorder", text: { key: "Return cards to deck" }, enabled: true },
      ...(origins.length ? [{ id: "starcall", text: { key: "Starcall" }, enabled: true }] : []),
    ],
  });
  const operation = request.values["glimpse-action"];
  if (operation === undefined) return result("incomplete");
  values["glimpse-action"] = operation;
  if (
    !Array.isArray(operation) ||
    operation.length !== 1 ||
    !["reorder", "starcall"].includes(operation[0]!) ||
    (operation[0] === "starcall" && !origins.length)
  )
    return result("invalid", "Choose an available Glimpse action.");
  let sourceId: ReturnType<typeof grandArchiveObjectId> | undefined;
  if (operation[0] === "starcall") {
    inputs.push({
      id: "cardId",
      kind: "entity-selection",
      role: "source",
      entityKinds: ["card"],
      required: true,
      min: 1,
      max: 1,
      ordered: false,
      text: { key: "Choose a card to Starcall" },
      candidates: origins.map((origin) => candidate(origin.cardId)),
    });
    const selected = request.values.cardId;
    if (selected === undefined) return result("incomplete");
    values.cardId = selected;
    if (
      !Array.isArray(selected) ||
      selected.length !== 1 ||
      !origins.some((origin) => origin.cardId === selected[0])
    )
      return result("invalid", "Choose an eligible Starcall card.");
    sourceId = grandArchiveObjectId(selected[0]!);
  }
  const loads: {
    cardId: ReturnType<typeof grandArchiveObjectId>;
    weaponId: ReturnType<typeof grandArchiveObjectId>;
  }[] = [];
  for (const cardId of [...new Set(loadOptions.map((load) => load.cardId))].filter(
    (id) => id !== sourceId,
  )) {
    const id = `glimpse-load:${cardId}`,
      options = loadOptions.filter((load) => load.cardId === cardId);
    inputs.push({
      id,
      kind: "entity-selection",
      role: "target",
      entityKinds: ["card"],
      required: false,
      min: 0,
      max: 1,
      ordered: false,
      text: {
        key: `Load ${candidate(cardId).text?.key ?? "card"} into a weapon, or leave it in the deck`,
      },
      candidates: options.map((load) => candidate(load.weaponId)),
    });
    const selected = request.values[id];
    if (selected === undefined) continue;
    values[id] = selected;
    if (
      !Array.isArray(selected) ||
      selected.length > 1 ||
      (selected.length === 1 && !options.some((load) => load.weaponId === selected[0]))
    )
      return result("invalid", "Choose an eligible Aetherwing weapon.");
    if (selected.length) loads.push({ cardId, weaponId: grandArchiveObjectId(selected[0]!) });
  }
  const remaining = decision.cardIds.filter((id) => !loads.some((load) => load.cardId === id));
  const orderId = sourceId ? `starcall-order:${sourceId}` : "glimpse-order";
  inputs.push({
    id: orderId,
    kind: "entity-partition",
    entityKind: "card",
    required: true,
    text: { key: "Arrange the viewed cards" },
    assignment: "exhaustive",
    candidates: remaining.map(candidate),
    routes: sourceId
      ? [
          {
            id: "starcall",
            text: { key: "Starcall" },
            kind: "destination",
            ordered: true,
            orderDirection: "top-first",
            candidateIds: [sourceId],
            min: 1,
            max: 1,
          },
          {
            id: "bottom",
            text: { key: "Bottom of deck" },
            kind: "destination",
            ordered: true,
            orderDirection: "top-first",
            candidateIds: remaining.filter((id) => id !== sourceId),
            min: remaining.length - 1,
            max: remaining.length - 1,
          },
        ]
      : ["top", "bottom"].map((id) => ({
          id,
          text: { key: id === "top" ? "Top of deck" : "Bottom of deck" },
          kind: "destination" as const,
          ordered: true,
          orderDirection: "top-first" as const,
          candidateIds: remaining,
          min: 0,
          max: remaining.length,
        })),
  });
  const order = request.values[orderId];
  if (order === undefined) return result("incomplete");
  values[orderId] = order;
  const prefix = result("ready").result;
  if (prefix.status === "unavailable") return unavailable("Glimpse form unavailable.");
  if (
    !validateInteractionSubmission(
      grandArchivePreviewView(actorId, prefix),
      buildInteractionSubmission({
        view: grandArchivePreviewView(actorId, prefix),
        action: prefix.action,
        values,
      }),
    ).ok
  )
    return result("invalid", "Assign every viewed card to a legal destination exactly once.");
  if (
    !order ||
    typeof order !== "object" ||
    Array.isArray(order) ||
    !Array.isArray(order.bottom) ||
    (!sourceId && !Array.isArray(order.top))
  )
    return result("invalid", "Choose top and bottom card order.");
  const bottom = order.bottom.map(grandArchiveObjectId);
  if (!sourceId) {
    const command = {
      move: "answer-decision" as const,
      decisionId: decision.id,
      stateVersion: decision.stateVersion,
      answer: { kind: "reorder", top: order.top, bottom, loads },
    };
    const probe = runtime.probe(command, { playerId, expectedStateVersion: state.stateVersion });
    return probe.ok ? { ...result("ready"), command } : result("invalid", probe.message);
  }
  const prefixIds = new Set(inputs.map((input) => input.id));
  const draft = Object.fromEntries(
    Object.entries(request.values).filter(([id]) => !prefixIds.has(id)),
  );
  const inner = previewGrandArchiveInteraction(runtime, actorId, {
    ...request,
    actionId: `grand-archive:starcall:${decision.id}:${sourceId}`,
    values: {
      ...draft,
      "glimpse-bottom": bottom,
      ...Object.fromEntries(loads.map((load) => [`glimpse-load:${load.cardId}`, [load.weaponId]])),
    },
  });
  if (inner.result.status === "unavailable") return result("invalid", inner.result.message);
  const innerIds = new Set(inner.result.action.inputs.map((input) => input.id));
  inputs.push(...inner.result.action.inputs);
  for (const [id, value] of Object.entries(inner.result.values))
    if (innerIds.has(id)) values[id] = value;
  return {
    ...result(inner.result.status, inner.result.message),
    ...(inner.command ? { command: inner.command } : {}),
  };
}
