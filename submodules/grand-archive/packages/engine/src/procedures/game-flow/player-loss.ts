import type { GrandArchiveCommandHandlerContext } from "../../commands/handler-context.ts";
import { handleGrandArchiveAnswerDecision } from "../../commands/handlers/answer-decision.ts";
import { advanceGrandArchivePregameActions } from "../../commands/handlers/complete-pregame-actions.ts";
import type { GrandArchiveCommandTransition } from "../../kernel/command-results.ts";
import type { GrandArchiveProposedEvent } from "../../kernel/events.ts";
import { recheckGrandArchiveSharedReserve } from "../decisions/continuations/shared-reserve.ts";
import { resumeGrandArchiveEffectResolution } from "../effects/stack-resolution.ts";
import {
  grandArchiveOpportunityIsSuppressed,
  grandArchiveTurnOpportunityHolder,
  openGrandArchiveOpportunity,
} from "./opportunity.ts";

/** Ending the Game 8. Keep the resolution and its remaining instructions,
 * but skip the instruction that requires a choice no player can now make. */
const suspendedInstructions = {
  "resolve-effect-choice": "pendingChoice",
  "retarget-stack-item": "pendingRetarget",
  "remode-stack-item": "pendingRemode",
  "resolve-level-up": "pendingLevelUp",
  "resolve-direction-choice": "pendingDirectionChoice",
  "resolve-distribution": "pendingDistribution",
  "resolve-move-partition": "pendingMovePartition",
  "resolve-counter-allocation": "pendingCounterAllocation",
  "announce-effect-attack": "pendingEffectAttack",
  "announce-effect-materialization": "pendingMaterialization",
  "announce-effect-activation": "pendingActivation",
  "resolve-glimpse": "pendingGlimpse",
} as const;

/** Concession 1–4. A player can leave even while the engine is waiting for input. */
export function continueGrandArchiveLostPlayerWait(
  match: GrandArchiveCommandHandlerContext,
): GrandArchiveCommandTransition | undefined {
  const state = match.getState();
  const { decision, players, pregame, resolution } = state;
  if (!decision) {
    if (state.status !== "pregame" || pregame?.stage !== "player-actions") return;
    const next = state.turnOrder[pregame.currentPlayerIndex];
    if (next && players[next]?.lost) return advanceGrandArchivePregameActions(match, next);
    return;
  }
  const cause = { kind: "rule", rule: "lost-player-decision-ended" } as const;
  const cleared: GrandArchiveProposedEvent = {
    type: "decision-cleared",
    decisionId: decision.id,
    cause,
  };
  if (
    (decision.kind === "choose-retaliators" && players[state.turn.playerId]?.lost) ||
    (decision.kind === "choose-delegated-defender" && players[decision.attackingPlayerId]?.lost)
  ) {
    // Nobody has to defend an attack after its turn player has left.
    return match.commit([cleared]);
  }
  if (decision.kind === "share-reserve") {
    // Concession can remove a previous offer or a later payer while the
    // current player is still in the game. Reprice the uncommitted proposal.
    if (
      !state.eventHistory.some(
        (event) => event.stateVersion > decision.stateVersion && event.type === "player-lost",
      )
    )
      return;
    return recheckGrandArchiveSharedReserve(match, decision, cleared);
  }
  if (!players[decision.playerId]?.lost) return;

  // Keep the normal continuation for a refusal or a pass. In particular,
  // another controller may still get a payment, retaliation or selection.
  const resume = (answer: unknown) =>
    handleGrandArchiveAnswerDecision(match, decision.playerId, {
      move: "answer-decision",
      decisionId: decision.id,
      stateVersion: decision.stateVersion,
      answer,
    });
  switch (decision.kind) {
    case "choose-replacement":
      return resume(decision.mode === "order" ? decision.candidateIds[0] : false);
    case "choose-retaliators":
      return resume([]);
    case "resolve-effect-payment":
    case "resolve-optional-effect":
      return resume(false);
    case "resolve-critical":
    case "choose-unique-object":
    case "order-triggered-abilities":
    case "order-retaliation-damage":
    case "discard-to-influence-limit":
    case "choose-recollection":
      // The pending pre-commit, trigger batch or turn procedure is still
      // present. Stabilization continues it using the surviving players.
      return match.commit([cleared]);
    case "announce-triggered-ability":
    case "choose-preserve-destination":
    case "declare-resolved-attack":
    case "pay-delegated-attack":
    case "choose-delegated-defender": {
      const events: GrandArchiveProposedEvent[] = [cleared];
      if (decision.kind === "announce-triggered-ability") {
        events.push({
          type: "pending-trigger-removed",
          triggerId: decision.pendingTriggerId,
          cause,
        });
      }
      if (
        decision.kind === "choose-delegated-defender" &&
        decision.resolvedAttack &&
        decision.attackCardId
      ) {
        events.push({
          type: "object-moved",
          objectId: decision.attackCardId,
          from: "intent",
          to: "graveyard",
          cause,
        });
      }
      const holder = grandArchiveTurnOpportunityHolder(state);
      if (holder && !state.opportunity && !grandArchiveOpportunityIsSuppressed(state)) {
        events.push({
          type: "opportunity-opened",
          window: openGrandArchiveOpportunity(state, holder, "state-based-stack-change"),
          cause,
        });
      }
      return match.commit(events);
    }
    default: {
      if (!resolution || resolution.stackItemId !== decision.stackItemId) {
        throw new Error("Lost player's effect is no longer suspended");
      }
      if (resolution.pendingChoice?.simultaneous) return resume([]);
      const key = suspendedInstructions[decision.kind];
      const { [key]: _skipped, ...remaining } = resolution;
      const choice = resolution.pendingChoice;
      const attempt = resolution.pendingMaterialization?.attemptBinding;
      const empty =
        choice?.bindResultAs ??
        resolution.pendingCounterAllocation?.bindResultAs ??
        resolution.pendingGlimpse?.bindResultAs;
      const kernel = match.getKernel();
      const transaction = kernel.transact(state, [cleared]);
      const continued = resumeGrandArchiveEffectResolution(
        match.getProgram(),
        transaction.state,
        kernel,
        {
          ...remaining,
          bindings: {
            ...resolution.bindings,
            ...(choice ? { [choice.selection.id]: [] } : {}),
            ...(empty ? { [empty]: [] } : {}),
            ...(attempt ? { [attempt]: false } : {}),
          },
        },
      );
      match.replaceState(continued.state);
      const events = [...transaction.result.events, ...continued.events];
      if (continued.paused) return { ok: true, state: continued.state, events };
      return match.stabilize(events, continued.triggerEvents);
    }
  }
}
