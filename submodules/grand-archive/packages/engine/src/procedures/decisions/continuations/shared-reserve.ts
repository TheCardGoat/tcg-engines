import type { GrandArchiveCommandSuccess } from "../../../kernel/command-results.ts";
import { resumeGrandArchiveEffectResolution } from "../../effects/stack-resolution.ts";
import type { GrandArchiveCommandHandlerContext } from "../../../commands/handler-context.ts";
import { grandArchiveActivationFailure } from "../../../commands/handlers/activation-failure.ts";
import { grandArchiveObjectFace } from "../../../game/card-runtime.ts";
import { grandArchiveDecisionId, type GrandArchivePlayerId } from "../../../game/identity.ts";
import type {
  GrandArchiveSharedReserveContinuation,
  GrandArchiveDecision,
} from "../../../game/model.ts";
import type { GrandArchiveProposedEvent } from "../../../kernel/events.ts";
import { proposeGrandArchiveCardActivation } from "../../activation/activation.ts";
import { grandArchiveReservePaymentSourceId } from "../../activation/costs.ts";
import {
  GrandArchiveSharedReserveRequired,
  grandArchiveReservePayers,
} from "../../activation/shared-reserve.ts";
import { GrandArchiveDecisionAnswerCodec } from "../answer-codec.ts";
import type { GrandArchiveDecisionResolver } from "../types.ts";

/** An activation granted by another effect must resume that exact effect.
 * A failed shared payment leaves the card where it was and pays no costs. */
function finishActivation(
  match: GrandArchiveCommandHandlerContext,
  cleared: readonly GrandArchiveProposedEvent[],
  activationEvents: readonly GrandArchiveProposedEvent[],
): GrandArchiveCommandSuccess {
  const state = match.getState();
  const resolution = state.resolution;
  if (!resolution?.pendingActivation) return match.commit([...cleared, ...activationEvents]);
  const { pendingActivation: _pendingActivation, ...baseResolution } = resolution;
  const transaction = match.getKernel().transact(state, [
    ...cleared,
    {
      type: "effect-resolution-suspended",
      resolution: baseResolution,
      cause: { kind: "stack-item", stackItemId: resolution.stackItemId },
    },
    ...activationEvents,
  ]);
  match.replaceState(transaction.state);
  const events = [...transaction.result.events];
  if (match.getState().decision?.kind === "choose-replacement") {
    return { ok: true, state: match.getState(), events };
  }
  const currentResolution = match.getState().resolution;
  if (!currentResolution) throw new Error("Effect activation lost its suspended resolution");
  const continuation = resumeGrandArchiveEffectResolution(
    match.getProgram(),
    match.getState(),
    match.getKernel(),
    currentResolution,
  );
  match.replaceState(continuation.state);
  events.push(...continuation.events);
  if (continuation.paused) return { ok: true, state: match.getState(), events };
  return match.stabilize(events, continuation.triggerEvents);
}

export function submitGrandArchiveActivation(
  match: GrandArchiveCommandHandlerContext,
  controllerId: GrandArchivePlayerId,
  command: GrandArchiveSharedReserveContinuation["command"],
  cleared: readonly GrandArchiveProposedEvent[] = [],
): GrandArchiveCommandSuccess {
  const state = match.getState();
  const effect = state.resolution?.pendingActivation;
  if (effect && (effect.cardId !== command.cardId || effect.playerId !== controllerId)) {
    throw new Error("Shared payment does not match the suspended activation");
  }
  try {
    const proposal = proposeGrandArchiveCardActivation(
      match.getProgram(),
      state,
      controllerId,
      command,
      effect ? { effect } : {},
    );
    return finishActivation(match, cleared, proposal.events);
  } catch (error) {
    if (!(error instanceof GrandArchiveSharedReserveRequired)) throw error;
    return continueGrandArchiveSharedReserve(
      match,
      controllerId,
      { command, amount: error.amount, offers: [] },
      cleared,
    );
  }
}

function continueGrandArchiveSharedReserve(
  match: GrandArchiveCommandHandlerContext,
  controllerId: GrandArchivePlayerId,
  continuation: GrandArchiveSharedReserveContinuation,
  cleared: readonly GrandArchiveProposedEvent[] = [],
) {
  const program = match.getProgram();
  const state = match.getState();
  const { offers, command, amount } = continuation;
  const card = state.objects[command.cardId];
  if (!card) throw new Error("Missing announced card");
  const remaining = amount - offers.reduce((sum, offer) => sum + offer.sourceIds.length, 0);
  if (remaining === 0) {
    const effect = state.resolution?.pendingActivation;
    if (effect && (effect.cardId !== command.cardId || effect.playerId !== controllerId)) {
      throw new Error("Shared payment does not match the suspended activation");
    }
    const proposal = proposeGrandArchiveCardActivation(program, state, controllerId, command, {
      sharedReserve: offers,
      ...(effect ? { effect } : {}),
    });
    return finishActivation(match, cleared, proposal.events);
  }
  const available = grandArchiveReservePayers(program, state, controllerId, card.id).slice(
    offers.length,
  );
  const payer = available[0];
  if (!payer || available.reduce((sum, p) => sum + p.sources.length, 0) < remaining) {
    // No cards or objects have been moved or rested. An opponent may freely
    // decline even if this makes the announced activation impossible.
    if (!cleared.length) throw new Error("Not enough reserve sources for the shared cost");
    return finishActivation(match, cleared, []);
  }
  return match.commit([
    ...cleared,
    {
      type: "decision-created",
      decision: {
        id: grandArchiveDecisionId(`decision-${state.nextDecisionOrdinal}`),
        kind: "share-reserve",
        playerId: payer.playerId,
        controllerId,
        cardName: grandArchiveObjectFace(program, card).name,
        candidateIds: payer.sources.map(grandArchiveReservePaymentSourceId),
        remaining,
        targetIds: Object.values(command.targets ?? {}).flat(),
        continuation,
        stateVersion: state.stateVersion + cleared.length + 1,
      },
      actorId: controllerId,
      cause: { kind: "command", move: "activate-card" },
    },
  ]);
}

/** Ending the Game 7–8 and Card Activation 1.8.3. No sources have
 * been charged yet. Preserve live offers in order and drop a departed player's
 * cards. If the announcement can no longer be paid, resume the parent effect. */
export function recheckGrandArchiveSharedReserve(
  match: GrandArchiveCommandHandlerContext,
  decision: Extract<GrandArchiveDecision, { kind: "share-reserve" }>,
  cleared: GrandArchiveProposedEvent,
): GrandArchiveCommandSuccess {
  const state = match.getState();
  const { controllerId, continuation } = decision;
  const { command, amount } = continuation;
  const cancel = () => finishActivation(match, [cleared], []);
  if (state.players[controllerId]?.lost || !state.objects[command.cardId]) return cancel();
  const effect = state.resolution?.pendingActivation;
  try {
    // Recheck target legality and cost modifiers before asking another player.
    proposeGrandArchiveCardActivation(
      match.getProgram(),
      state,
      controllerId,
      command,
      effect ? { effect } : {},
    );
    return cancel();
  } catch (error) {
    if (!(error instanceof GrandArchiveSharedReserveRequired) || error.amount !== amount) {
      if (grandArchiveActivationFailure(match, error).code !== "illegal-command") throw error;
      return cancel();
    }
  }
  const offers = continuation.offers.filter((offer) => !state.players[offer.playerId]?.lost);
  const payers = grandArchiveReservePayers(match.getProgram(), state, controllerId, command.cardId);
  for (const [index, offer] of offers.entries()) {
    const payer = payers[index];
    if (
      !payer ||
      payer.playerId !== offer.playerId ||
      offer.sourceIds.some(
        (id) => !payer.sources.some((src) => grandArchiveReservePaymentSourceId(src) === id),
      )
    )
      return cancel();
  }
  return continueGrandArchiveSharedReserve(match, controllerId, { command, amount, offers }, [
    cleared,
  ]);
}

export const resolveGrandArchiveSharedReserveDecision: GrandArchiveDecisionResolver<
  "share-reserve"
> = ({ match, decision, command, playerId }) => {
  const ids = Array.isArray(command.answer)
    ? new GrandArchiveDecisionAnswerCodec(match).parseKnownObjectIds(command.answer)
    : null;
  if (
    !ids ||
    ids.length > decision.remaining ||
    new Set(ids).size !== ids.length ||
    (playerId === decision.controllerId && ids.length !== decision.remaining) ||
    ids.some((id) => !decision.candidateIds.includes(id))
  ) {
    return match.failure("illegal-command", "Invalid shared reserve selection");
  }
  const original = match.getState();
  try {
    return continueGrandArchiveSharedReserve(
      match,
      decision.controllerId,
      {
        ...decision.continuation,
        offers: [...decision.continuation.offers, { playerId, sourceIds: ids }],
      },
      [
        {
          type: "decision-cleared",
          decisionId: decision.id,
          actorId: playerId,
          cause: { kind: "command", move: "answer-decision" },
        },
      ],
    );
  } catch (error) {
    match.replaceState(original);
    return grandArchiveActivationFailure(match, error);
  }
};
