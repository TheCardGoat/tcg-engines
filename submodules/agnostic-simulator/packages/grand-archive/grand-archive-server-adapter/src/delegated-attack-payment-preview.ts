import {
  type EntityCandidate,
  type InteractionPreviewRequest,
  type InteractionAction,
  type InteractionInput,
} from "@tcg/protocol";
import {
  previewGrandArchiveDelegatedAttackPayment,
  projectGrandArchiveViewerState,
  type GrandArchiveMatchRuntime,
} from "@tcg/grand-archive-engine/simulator";
import { grandArchivePlayerId } from "@tcg/grand-archive-engine/runtime";
import {
  grandArchivePaymentInputs,
  readGrandArchivePaymentDraft,
} from "./ability-payment-preview.ts";
import type { GrandArchiveInteractionPreview } from "./interaction-preview.ts";

export const GRAND_ARCHIVE_DELEGATED_PAYMENT_ACTION_ID = "grand-archive:decision:delegated-payment";
export function previewGrandArchiveDelegatedPaymentInteraction(
  runtime: GrandArchiveMatchRuntime,
  actorId: string,
  request: InteractionPreviewRequest,
): GrandArchiveInteractionPreview {
  const stateVersion = runtime.state.stateVersion;
  const unavailable = (message: string): GrandArchiveInteractionPreview => ({
    result: { status: "unavailable", stateVersion, message },
  });
  const decision = runtime.state.decision;
  if (decision?.kind !== "pay-delegated-attack" || decision.playerId !== actorId)
    return unavailable("Attack payment is not pending for this player.");
  const choiceInput: InteractionInput = {
    id: "attack-payment-choice",
    kind: "option-selection",
    text: { key: "Pay the attack cost or decline this attack." },
    required: true,
    min: 1,
    max: 1,
    options: [
      { id: "pay", text: { key: "Pay attack cost" }, enabled: true },
      { id: "decline", text: { key: "Decline attack" }, enabled: true },
    ],
  };
  const action = (inputs: InteractionInput[]): InteractionAction => ({
    id: request.actionId,
    requestId: `grand-archive:preview:${stateVersion}:${request.actionId}`,
    intent: "custom",
    text: { key: "Attack payment" },
    enabled: true,
    requiresPreview: true,
    inputs,
  });
  const choice = request.values["attack-payment-choice"];
  if (choice === undefined)
    return {
      result: {
        status: "incomplete",
        stateVersion,
        action: action([choiceInput]),
        values: {},
        ignoredInputIds: Object.keys(request.values),
      },
    };
  if (!Array.isArray(choice) || choice.length !== 1 || !["pay", "decline"].includes(choice[0]!))
    return unavailable("Choose payment or decline.");
  if (choice[0] === "decline")
    return {
      result: {
        status: "ready",
        stateVersion,
        action: action([choiceInput]),
        values: { "attack-payment-choice": choice },
        ignoredInputIds: Object.keys(request.values).filter((id) => id !== "attack-payment-choice"),
      },
      command: {
        move: "answer-decision",
        decisionId: decision.id,
        stateVersion: decision.stateVersion,
        answer: "decline",
      },
    };
  try {
    const { brewIngredientIds, kindleCardIds, paymentContributions, ...payment } =
      readGrandArchivePaymentDraft(request.values, { runtime, actorId });
    if (
      brewIngredientIds ||
      kindleCardIds ||
      paymentContributions ||
      Object.keys(request.values).some(
        (id) => id !== "attack-payment-choice" && !id.startsWith("payment:"),
      )
    )
      return unavailable("Unsupported attack payment input.");
    const preview = previewGrandArchiveDelegatedAttackPayment(runtime.program, runtime.state, {
      playerId: grandArchivePlayerId(actorId),
      expectedStateVersion: stateVersion,
      payment,
    });
    if (preview.status === "unavailable")
      return unavailable(preview.message ?? "Attack payment unavailable.");
    const candidates = new Map<string, EntityCandidate>();
    const viewer = projectGrandArchiveViewerState(
      runtime.program,
      runtime.state,
      grandArchivePlayerId(actorId),
    );
    for (const player of viewer.players)
      for (const zone of Object.values(player.zones))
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
    const inputs = [choiceInput, ...grandArchivePaymentInputs(preview.paymentSteps, candidates)];
    const values = Object.fromEntries(
      inputs.flatMap((input) =>
        request.values[input.id] === undefined ? [] : [[input.id, request.values[input.id]!]],
      ),
    );
    return {
      result: {
        status: preview.status,
        stateVersion,
        action: action(inputs),
        values,
        ignoredInputIds: Object.keys(request.values).filter(
          (id) => !inputs.some((input) => input.id === id),
        ),
        ...(preview.status !== "ready" && preview.message ? { message: preview.message } : {}),
      },
      ...(preview.status === "ready" ? { command: preview.command } : {}),
    };
  } catch (error) {
    if (error instanceof Error && error.constructor === Error) return unavailable(error.message);
    throw error;
  }
}
