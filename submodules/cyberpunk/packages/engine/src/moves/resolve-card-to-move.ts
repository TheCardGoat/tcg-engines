import type { CardInstanceId } from "../types/branded.ts";
import type { MoveDefinition, MoveInput } from "../types/commands.ts";
import type { ChooseCardToMovePendingChoice } from "../types/match-state.ts";
import {
  enqueueEventTriggers,
  executeAbilityEffects,
  resumeCurrentTrigger,
} from "../ability-executor.ts";
import {
  bottomDeckCardsSimultaneously,
  deckOrderBatches,
  topDeckCardsSimultaneously,
} from "../effects/bottom-deck.ts";
import type { ResolutionContext } from "../effects/target-resolver.ts";
import { removeFromGameIfLegendMovesToInvalidArea } from "./remove-from-game.ts";
import { tryDefOf } from "../state/lookups.ts";
import { listLegalGearAttachHosts } from "../state/gear-attachment.ts";
import { captureDefeatedCardSnapshot } from "../state/defeated-card-snapshot.ts";
import type { MatchState } from "../types/match-state.ts";

export interface ResolveCardToMoveInput extends MoveInput {
  args: {
    cardId?: string;
    pass?: boolean;
  };
}

export const resolveCardToMoveMove: MoveDefinition<ResolveCardToMoveInput> = {
  handlesPendingChoice: true,

  available({ state, playerId }) {
    const choice = state.G.turnMetadata.pendingChoice;
    if (!choice || choice.type !== "chooseCardToMove") return false;
    return (choice.chooserId as string) === (playerId as string);
  },

  validate({ state, playerId, input }) {
    const choice = state.G.turnMetadata.pendingChoice;
    if (!choice || choice.type !== "chooseCardToMove") {
      return { valid: false, error: "No chooseCardToMove pending", errorCode: "NO_PENDING_CHOICE" };
    }
    if ((choice.chooserId as string) !== (playerId as string)) {
      return { valid: false, error: "Not your choice to resolve", errorCode: "NOT_YOUR_CHOICE" };
    }
    if (input.args.pass) return { valid: true };
    const { cardId } = input.args;
    if (!cardId) {
      return {
        valid: false,
        error: "Must provide cardId or pass:true",
        errorCode: "INVALID_INPUT",
      };
    }
    const typedChoice = choice as ChooseCardToMovePendingChoice;
    if (!typedChoice.payload.cardIds.includes(cardId as CardInstanceId)) {
      return { valid: false, error: "Card is not a valid choice", errorCode: "INVALID_CHOICE" };
    }
    const attachToId = typedChoice.payload.resolvedAttachToId;
    if (
      attachToId &&
      !listLegalGearAttachHosts(
        state as MatchState,
        cardId as CardInstanceId,
        typedChoice.payload.sourcePlayerId,
      ).includes(attachToId)
    ) {
      return { valid: false, error: "Invalid gear attach host", errorCode: "INVALID_CHOICE" };
    }
    return { valid: true };
  },

  execute({ state, playerId, input, operations }) {
    const choice = state.G.turnMetadata.pendingChoice as ChooseCardToMovePendingChoice;
    const {
      resolvedAttachToId,
      destination,
      boundTargets,
      sourceCardId,
      sourcePlayerId,
      abilityIndex,
      ifEffects,
      elseEffects,
    } = choice.payload;

    operations.game.setPendingChoice(undefined);

    const ctx: ResolutionContext = {
      state,
      sourceCardId,
      sourcePlayerId,
      abilityIndex,
      contextTargets: {},
      boundTargets,
    };

    if (input.args.pass) {
      const followupStatus = executeAbilityEffects(elseEffects, ctx, operations, 0, {
        nested: true,
      });
      operations.log.emit({
        type: "resolveCardToMove",
        playerId,
        timestamp: Date.now(),
        turnNumber: state.G.turnMetadata.turnNumber,
        passed: true,
      });
      if (followupStatus === "suspended") return;
      resumeCurrentTrigger(state, operations);
      return;
    }

    const { cardId } = input.args;
    if (!cardId) return;

    const card = state.G.cardIndex[cardId];
    if (!card) return;
    const def = tryDefOf(card);
    const cardName = def?.displayName ?? def?.name;

    if (resolvedAttachToId) {
      // Attach-to-unit flow (e.g. Panam): detach gear, move to field, attach to target.
      if (card.meta.attachedToId) {
        operations.card.detachGear(cardId as CardInstanceId);
      }
      operations.zone.moveCard(cardId as CardInstanceId, "field", playerId);
      operations.card.attachGear(cardId as CardInstanceId, resolvedAttachToId as CardInstanceId);
    } else if (destination === "deckTop" && choice.payload.order === "playerChoice") {
      const batches = deckOrderBatches([cardId as CardInstanceId], state);
      const first = batches[0];
      if (!first) return;
      operations.game.setPendingChoice({
        type: "chooseTarget",
        chooserId: first.ownerId,
        effectId: state.G.turnMetadata.currentTrigger?.id ?? "",
        payload: {
          type: "effectTarget",
          targetKind: "card",
          targetPurpose: "deckOrder",
          eligibleIds: first.cardIds.map(String),
          min: first.cardIds.length,
          max: first.cardIds.length,
          sourceCardId,
          sourcePlayerId,
          abilityIndex,
          contextTargets: {},
          boundTargets,
          deckOrder: { batches, ordered: [], index: 0 },
        },
      });
      return;
    } else if (destination === "deckBottom" || destination === "deckTop") {
      if (destination === "deckTop")
        topDeckCardsSimultaneously([cardId as CardInstanceId], state, operations);
      else bottomDeckCardsSimultaneously([cardId as CardInstanceId], state, operations);
    } else if (choice.payload.defeat) {
      // Defeat-branded trash move ("You may defeat X" offered through ifYouDo).
      // CR 11.19.2 — the moved card and its attached Gear count as defeated:
      // emit cardDefeated and enqueue {Defeated} triggers like handleDefeat.
      const attachedGearIds = [...(card.meta.attachedGearIds ?? [])];
      const snapshot = captureDefeatedCardSnapshot(state, cardId as CardInstanceId);
      const gearSnapshots = new Map(
        attachedGearIds.map((gearId) => [gearId, captureDefeatedCardSnapshot(state, gearId)]),
      );
      const defeatedHostId = snapshot.attachedToId ?? undefined;
      if (card.meta.attachedToId) {
        operations.card.detachGear(cardId as CardInstanceId);
      }
      operations.card.moveAttachedGear(cardId as CardInstanceId, "trash");
      operations.zone.moveCard(cardId as CardInstanceId, "trash", card.ownerId);
      const defeatedEvent = {
        type: "cardDefeated" as const,
        cardId: cardId as CardInstanceId,
        defeatedBy: sourceCardId,
        playerId: card.ownerId,
        snapshot,
        // The card was detached above; carry the host so `selector: "host"`
        // still resolves for the defeated Gear's own {Defeated} effects.
        ...(defeatedHostId ? { hostId: defeatedHostId } : {}),
      };
      operations.event.emit(defeatedEvent);
      enqueueEventTriggers(defeatedEvent, state, operations);
      for (const gearId of attachedGearIds) {
        const gear = state.G.cardIndex[gearId as string];
        const gearSnapshot = gearSnapshots.get(gearId);
        if (!gear || !gearSnapshot) continue;
        const gearEvent = {
          type: "cardDefeated" as const,
          cardId: gearId as CardInstanceId,
          defeatedBy: sourceCardId,
          playerId: gear.controllerId,
          snapshot: gearSnapshot,
          hostId: cardId as CardInstanceId,
          hostSnapshot: snapshot,
        };
        operations.event.emit(gearEvent);
        enqueueEventTriggers(gearEvent, state, operations);
      }
      removeFromGameIfLegendMovesToInvalidArea(state, operations, cardId as CardInstanceId);
    } else {
      // Generic move to a destination zone (e.g. discard to trash).
      const destZone = (destination ?? "trash") as import("@tcg/cyberpunk-types").CardZone;
      if (card.meta.attachedToId) {
        operations.card.detachGear(cardId as CardInstanceId);
      }
      operations.card.moveAttachedGear(cardId as CardInstanceId, destZone);
      operations.zone.moveCard(cardId as CardInstanceId, destZone, card.ownerId);
      removeFromGameIfLegendMovesToInvalidArea(state, operations, cardId as CardInstanceId);
    }

    const followupStatus = executeAbilityEffects(ifEffects, ctx, operations, 0, { nested: true });

    operations.log.emit({
      type: "resolveCardToMove",
      playerId,
      timestamp: Date.now(),
      turnNumber: state.G.turnMetadata.turnNumber,
      cardId: cardId as CardInstanceId,
      cardName,
    });
    if (followupStatus === "suspended") return;
    resumeCurrentTrigger(state, operations);
  },
};
