import type { GrandArchiveMatchProgram } from "../../kernel/match-program.ts";
import type { GrandArchiveMatchState } from "../../game/model.ts";
import type { GrandArchiveAethercallingLoad } from "../../commands/commands.ts";
import type { GrandArchiveObjectId, GrandArchivePlayerId } from "../../game/identity.ts";
import type { GrandArchiveProposedEvent } from "../../kernel/events.ts";
import { grandArchiveObjectCurrentCharacteristics } from "../../rules/state/continuous.ts";
import { grandArchiveObjectHasActiveKeyword } from "../../rules/abilities/intrinsic-keywords.ts";
import { grandArchiveGrantedKeywordsForAction } from "../../rules/state/rule-modifications.ts";

/** Shared validation for committed Glimpse answers and read-only declaration previews. */
export function proposeGrandArchiveAethercallingLoads(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  loads: readonly GrandArchiveAethercallingLoad[],
  glimpsedCardIds: readonly GrandArchiveObjectId[],
  playerId: GrandArchivePlayerId,
): readonly GrandArchiveProposedEvent[] {
  if (new Set(loads.map((load) => load.cardId)).size !== loads.length) {
    throw new Error("A glimpsed card cannot be loaded more than once");
  }
  return loads.map((load) => {
    const card = state.objects[load.cardId];
    const weapon = state.objects[load.weaponId];
    if (
      !card ||
      card.zone !== "main-deck" ||
      card.ownerId !== playerId ||
      !glimpsedCardIds.includes(card.id)
    ) {
      throw new Error("Aethercalling can only load a card in the current Glimpse");
    }
    const grantedAethercalling = grandArchiveGrantedKeywordsForAction(
      program,
      state,
      playerId,
      "glimpse",
      card.id,
    ).some((keyword) => keyword.name === "aethercalling");
    if (
      !grandArchiveObjectHasActiveKeyword(program, state, card, "aethercalling") &&
      !grantedAethercalling
    ) {
      throw new Error("The glimpsed card does not have Aethercalling");
    }
    if (!weapon || weapon.zone !== "field" || weapon.controllerId !== playerId) {
      throw new Error("Aethercalling requires an Aetherwing weapon you control");
    }
    const weaponCharacteristics = grandArchiveObjectCurrentCharacteristics(program, state, weapon);
    if (
      !weaponCharacteristics.types.includes("WEAPON") ||
      (!weaponCharacteristics.subtypes.includes("AETHERWING") &&
        !grandArchiveObjectHasActiveKeyword(program, state, weapon, "aetherwing"))
    ) {
      throw new Error("Aethercalling requires an Aetherwing weapon you control");
    }
    return {
      type: "object-moved" as const,
      objectId: card.id,
      from: "main-deck" as const,
      to: "loaded" as const,
      hostId: weapon.id,
      actorId: playerId,
      gameActionKind: "special-game-action" as const,
      cause: { kind: "rule" as const, rule: "aethercalling-special-game-action" },
    };
  });
}

/** Only the chooser may inspect possible loads from the current Glimpse. */
export function listGrandArchiveAethercallingOptions(
  program: GrandArchiveMatchProgram,
  state: GrandArchiveMatchState,
  playerId: GrandArchivePlayerId,
): readonly GrandArchiveAethercallingLoad[] {
  const decision = state.decision;
  if (
    decision?.kind !== "resolve-glimpse" ||
    decision.playerId !== playerId ||
    state.resolution?.stackItemId !== decision.stackItemId ||
    !state.resolution.pendingGlimpse
  )
    return [];
  return decision.cardIds.flatMap((cardId) =>
    state.zones[playerId].field.flatMap((weaponId) => {
      const load = { cardId, weaponId };
      try {
        proposeGrandArchiveAethercallingLoads(program, state, [load], decision.cardIds, playerId);
        return [load];
      } catch (error) {
        if (error instanceof Error && error.constructor === Error) return [];
        throw error;
      }
    }),
  );
}
