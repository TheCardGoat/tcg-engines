import {
  type EntityCandidate,
  type InteractionAction,
  type InteractionInput,
  type InteractionPreviewRequest,
  type InteractionSubmissionValue,
} from "@tcg/protocol";
import {
  listGrandArchiveLegalMoves,
  previewGrandArchiveAttackPayment,
  previewGrandArchiveAttackDeclaration,
  projectGrandArchiveViewerState,
  type GrandArchiveMatchRuntime,
} from "@tcg/grand-archive-engine/simulator";
import { grandArchiveObjectId, grandArchivePlayerId } from "@tcg/grand-archive-engine/runtime";
import {
  grandArchivePaymentInputs,
  readGrandArchivePaymentDraft,
} from "./ability-payment-preview.ts";
import type { GrandArchiveInteractionPreview } from "./interaction-preview.ts";

export const GRAND_ARCHIVE_ATTACK_ACTION_ID = "grand-archive:attack";

/** Player declarations are independent of the bounded automation command list.
 * These visible candidates are a superset; canonical legality validates the
 * combined attacker, weapons and targets before exposing any payment. */
export function previewGrandArchiveAttackInteraction(
  runtime: GrandArchiveMatchRuntime,
  actorId: string,
  request: InteractionPreviewRequest,
): GrandArchiveInteractionPreview {
  const stateVersion = runtime.state.stateVersion;
  const unavailable = (message: string): GrandArchiveInteractionPreview => ({
    result: { status: "unavailable", stateVersion, message },
  });
  if (
    !listGrandArchiveLegalMoves(runtime.state, grandArchivePlayerId(actorId)).includes(
      "declare-attack",
    )
  )
    return unavailable("This player cannot declare an attack now.");
  const viewer = projectGrandArchiveViewerState(
    runtime.program,
    runtime.state,
    grandArchivePlayerId(actorId),
  );
  const candidates = new Map<string, EntityCandidate>();
  const ownField: string[] = [],
    opposingField: string[] = [],
    intent: string[] = [];
  const opponents: string[] = [];
  for (const player of viewer.players) {
    candidates.set(player.id, {
      entity: { kind: "player", instanceId: player.id, ownerId: player.id },
      text: { key: player.name },
      enabled: true,
    });
    if (player.id !== actorId && runtime.state.players[player.id]?.lost === false)
      opponents.push(player.id);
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
        if (object.zone === "field")
          (object.controllerId === actorId ? ownField : opposingField).push(object.id);
        if (object.zone === "intent" && object.controllerId === actorId) intent.push(object.id);
      }
  }
  if (!ownField.length) return unavailable("No attacking objects are available.");
  const inputs: InteractionInput[] = [];
  const values: Record<string, InteractionSubmissionValue> = {};
  const action = (): InteractionAction => ({
    id: request.actionId,
    requestId: `grand-archive:preview:${stateVersion}:${request.actionId}`,
    intent: "attack",
    text: { key: "Declare attack" },
    enabled: true,
    requiresPreview: true,
    inputs,
  });
  const result = (
    status: "incomplete" | "invalid" | "ready",
    message?: string,
  ): GrandArchiveInteractionPreview => ({
    result: {
      status,
      stateVersion,
      action: action(),
      values,
      ignoredInputIds: Object.keys(request.values).filter(
        (id) => !inputs.some((input) => input.id === id),
      ),
      ...(message ? { message } : {}),
    },
  });
  const choose = (
    id: string,
    text: string,
    eligible: readonly string[],
    min: number,
    max: number,
    role: "attacker" | "defender",
  ) => {
    inputs.push({
      id,
      kind: "entity-selection",
      role,
      text: { key: text },
      required: true,
      entityKinds: [id === "cleave-player" || id === "delegated-player" ? "player" : "card"],
      min,
      max,
      ordered: id === "attack-targets",
      candidates: eligible.flatMap((id) => candidates.get(id) ?? []),
    });
    const value = request.values[id];
    if (value !== undefined) values[id] = value;
    if (value === undefined) return undefined;
    if (
      !Array.isArray(value) ||
      value.length < min ||
      value.length > max ||
      new Set(value).size !== value.length ||
      value.some((id) => !eligible.includes(id))
    )
      throw new Error("Choose valid, distinct attack objects.");
    return value;
  };
  try {
    const attacker = choose("attacker", "Choose the attacker.", ownField, 1, 1, "attacker");
    if (!attacker) return result("incomplete");
    const weapons = choose(
      "weapons",
      "Choose wielded weapons or objects, or choose none.",
      ownField.filter((id) => id !== attacker[0]),
      0,
      ownField.length - 1,
      "attacker",
    );
    if (!weapons) return result("incomplete");
    let attackCards: string[] = [];
    if (intent.length) {
      const chosen = choose(
        "attack-card",
        "Choose the resolved Attack card, or choose none.",
        intent,
        0,
        1,
        "attacker",
      );
      if (!chosen) return result("incomplete");
      attackCards = chosen;
    }
    const declaration = previewGrandArchiveAttackDeclaration(runtime.program, runtime.state, {
      playerId: grandArchivePlayerId(actorId),
      expectedStateVersion: stateVersion,
      command: {
        attackerId: grandArchiveObjectId(attacker[0]!),
        weaponIds: weapons.map(grandArchiveObjectId),
        ...(attackCards[0] ? { attackCardId: grandArchiveObjectId(attackCards[0]) } : {}),
      },
    });
    if (declaration.status !== "ready")
      return declaration.status === "unavailable"
        ? unavailable(declaration.message)
        : result("invalid", declaration.message);
    const attackKind = declaration.hasCleave
      ? "cleave"
      : declaration.delegatePlayerCandidates
        ? "delegated"
        : "targeted";
    inputs.push({
      id: "attack-kind",
      kind: "option-selection",
      text: { key: "Choose how to declare defenders." },
      required: true,
      min: 1,
      max: 1,
      options: [
        {
          id: attackKind,
          text: {
            key: declaration.hasCleave
              ? "Cleave"
              : declaration.delegatePlayerCandidates
                ? "Opponent chooses defender"
                : "Choose targets",
          },
          enabled: true,
        },
      ],
    });
    const kind = request.values["attack-kind"];
    if (kind === undefined) return result("incomplete");
    values["attack-kind"] = kind;
    if (!Array.isArray(kind) || kind.length !== 1 || kind[0] !== attackKind)
      return result("invalid", "Choose an attack type.");
    const targetLimit = Math.min(
      opposingField.length,
      (attackKind === "targeted" ? 1 : 0) + declaration.additionalTargetLimit,
    );
    if (
      targetLimit === 0 &&
      request.values["attack-targets"] !== undefined &&
      (!Array.isArray(request.values["attack-targets"]) ||
        request.values["attack-targets"].length !== 0)
    )
      return result("invalid", "This attack cannot select additional targets.");
    const targets =
      targetLimit === 0
        ? []
        : choose(
            "attack-targets",
            kind[0] === "targeted"
              ? "Choose defending targets."
              : "Choose additional Multistrike targets, or choose none.",
            opposingField,
            kind[0] === "targeted" ? 1 : 0,
            targetLimit,
            "defender",
          );
    if (!targets) return result("incomplete");
    const cleave =
      kind[0] === "cleave"
        ? choose("cleave-player", "Choose the player hit by Cleave.", opponents, 1, 1, "defender")
        : [];
    if (!cleave) return result("incomplete");
    const delegated =
      kind[0] === "delegated"
        ? choose(
            "delegated-player",
            "Choose the opponent who selects the defender.",
            (declaration.delegatePlayerCandidates ?? []).filter((id) => opponents.includes(id)),
            1,
            1,
            "defender",
          )
        : [];
    if (!delegated) return result("incomplete");
    const payment = readGrandArchivePaymentDraft(request.values, { runtime, actorId });
    if (payment.brewIngredientIds || payment.kindleCardIds || payment.paymentContributions)
      return result("invalid", "This payment method does not apply to an attack declaration.");
    const {
      brewIngredientIds: _brew,
      kindleCardIds: _kindle,
      paymentContributions: _contributions,
      ...attackPayment
    } = payment;
    const preview = previewGrandArchiveAttackPayment(runtime.program, runtime.state, {
      playerId: grandArchivePlayerId(actorId),
      expectedStateVersion: stateVersion,
      command: {
        move: "declare-attack",
        attackerId: grandArchiveObjectId(attacker[0]!),
        targetIds: targets.map(grandArchiveObjectId),
        weaponIds: weapons.map(grandArchiveObjectId),
        ...(attackCards[0] ? { attackCardId: grandArchiveObjectId(attackCards[0]) } : {}),
        ...(cleave[0] ? { cleavePlayerId: grandArchivePlayerId(cleave[0]) } : {}),
        ...(delegated[0] ? { delegatePlayerId: grandArchivePlayerId(delegated[0]) } : {}),
        ...attackPayment,
      },
    });
    if (preview.status === "unavailable")
      return unavailable(preview.message ?? "Attack payment is unavailable.");
    inputs.push(...grandArchivePaymentInputs(preview.paymentSteps, candidates));
    for (const step of preview.paymentSteps)
      if (request.values[step.id] !== undefined) values[step.id] = request.values[step.id]!;
    return {
      ...result(preview.status, preview.status !== "ready" ? preview.message : undefined),
      ...(preview.status === "ready" ? { command: preview.command } : {}),
    };
  } catch (error) {
    if (error instanceof Error && error.constructor === Error)
      return result("invalid", error.message);
    throw error;
  }
}
