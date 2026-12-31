import type { GrandArchiveZone } from "@tcg/grand-archive-types";
import type { GrandArchiveProposedEvent } from "../kernel/events.ts";
import { GRAND_ARCHIVE_PRIVATE_ZONES } from "./zones.ts";
import type { GrandArchiveObjectId, GrandArchivePlayerId } from "./identity.ts";
import type { GrandArchiveCardInstance, GrandArchiveMatchState } from "./model.ts";

/**
 * Whether a viewer retained the identity of a currently face-down card in
 * banishment. Public vs Private Information 6.1 makes this historical: a
 * card that was public immediately before becoming private remains known.
 */
export function grandArchiveViewerRetainsBanishedIdentity(
  state: GrandArchiveMatchState,
  viewerId: GrandArchivePlayerId,
  objectId: GrandArchiveObjectId,
): boolean {
  const object = state.objects[objectId];
  if (!object || object.zone !== "banishment" || object.facing !== "face-down") return false;

  let entryIndex = -1;
  for (let index = state.eventHistory.length - 1; index >= 0; index -= 1) {
    const event = state.eventHistory[index];
    if (
      event?.type === "object-moved" &&
      event.objectId === objectId &&
      event.to === "banishment"
    ) {
      entryIndex = index;
      break;
    }
  }
  if (entryIndex < 0) return false;
  const entry = state.eventHistory[entryIndex];
  if (!entry || entry.type !== "object-moved") return false;

  const previousControllerId =
    entry.previousControllerId ?? entry.previousObject?.controllerId ?? object.controllerId;
  let known =
    entry.previousObject?.facing === "face-up" ||
    (viewerId === previousControllerId && entry.from !== "main-deck");

  for (const event of state.eventHistory.slice(entryIndex + 1)) {
    if (event.type === "card-revealed" && event.objectId === objectId) known = true;
    if (event.type === "object-facing-changed" && event.objectId === objectId) {
      if (event.facing === "face-up") known = true;
    }
    if (event.type === "object-controller-changed" && event.objectId === objectId) {
      const formerControllerId = event.previousBaseControllerId;
      if (viewerId === object.ownerId || viewerId === formerControllerId) known = false;
    }
  }
  return known;
}

/** Event-time identity knowledge for a zone change into a private facing. */
export function grandArchiveViewerKnowsMovedIdentity(
  viewerId: GrandArchivePlayerId,
  controllerId: GrandArchivePlayerId,
  event: {
    readonly from: import("@tcg/grand-archive-types").GrandArchiveZone;
    readonly to: import("@tcg/grand-archive-types").GrandArchiveZone;
    readonly entryFacing?: "face-up" | "face-down";
    readonly previousObject?: GrandArchiveCardInstance;
    readonly orderedPrivatePlacementKnowledge?: import("../kernel/events.ts").GrandArchiveOrderedPrivatePlacementKnowledge;
  },
): boolean {
  if (event.orderedPrivatePlacementKnowledge === "none") return false;
  if (event.orderedPrivatePlacementKnowledge === "owner-only") {
    return viewerId === event.previousObject?.ownerId;
  }
  if (event.previousObject?.facing === "face-up") return true;
  if (viewerId !== controllerId) return false;
  return !(
    event.from === "main-deck" &&
    event.to === "banishment" &&
    event.entryFacing === "face-down"
  );
}

/** A reveal lasts for the resolution, until the card moves or its zone is
 * reordered. A private look or a reveal after the event does not qualify. */
export function grandArchiveRevealedInResolution(
  state: GrandArchiveMatchState,
  object: GrandArchiveCardInstance,
  start: number | undefined,
  before?: GrandArchiveProposedEvent,
): boolean {
  return resolutionCardVisible(state, object, start, before);
}

/** A private look lasts through the viewer's related decision. A reveal
 * expires when resolution ends, the object moves or its zone is reordered. */
export function grandArchiveViewerSeesResolvingCard(
  state: GrandArchiveMatchState,
  viewerId: GrandArchivePlayerId,
  object: GrandArchiveCardInstance,
): boolean {
  // Glimpse records a keyword action instead of cards-looked-at. Reveal only
  // the named player's still-pending selection, never the rest of the deck.
  const decision = state.decision;
  if (
    decision?.kind === "resolve-glimpse" &&
    decision.playerId === viewerId &&
    state.resolution?.stackItemId === decision.stackItemId &&
    object.zone === "main-deck" &&
    object.ownerId === viewerId &&
    state.resolution.pendingGlimpse?.cardIds.includes(object.id) &&
    decision.cardIds.includes(object.id)
  )
    return true;
  return (
    state.resolution !== null &&
    resolutionCardVisible(
      state,
      object,
      state.resolution.startedEventHistoryIndex,
      undefined,
      viewerId,
    )
  );
}

function resolutionCardVisible(
  state: GrandArchiveMatchState,
  object: GrandArchiveCardInstance,
  start: number | undefined,
  before?: GrandArchiveProposedEvent,
  viewerId?: GrandArchivePlayerId,
): boolean {
  const history = state.eventHistory;
  let end = history.length;
  if (before && "stateVersion" in before) {
    // A committed move may have been observed after other events were added.
    while (end > 0 && history[end - 1]?.stateVersion !== before.stateVersion) end--;
    if (end === 0) return false;
    end--;
  }
  const first = start ?? end;
  for (let i = end - 1; i >= 0; i--) {
    const event = history[i]!;
    if (i < first && (!before?.gameEventId || before.gameEventId !== event.gameEventId)) break;
    if (event.type === "object-moved" && event.objectId === object.id) return false;
    if (
      event.type === "zone-reordered" &&
      event.playerId === object.ownerId &&
      event.zone === object.zone
    )
      return false;
    if (event.type === "card-revealed" && event.objectId === object.id)
      return !viewerId || !event.revealedBeforePrivateEntry;
    if (
      viewerId &&
      event.type === "cards-looked-at" &&
      event.playerId === viewerId &&
      event.objectIds.includes(object.id) &&
      // Grants use viewerKnowsPendingPlaySource: only the card being
      // announced stays known, even if the player looked at a larger set.
      (state.decision?.kind === "resolve-effect-choice" ||
        state.decision?.kind === "resolve-optional-effect") &&
      state.decision.playerId === viewerId &&
      state.decision.stackItemId === state.resolution?.stackItemId &&
      event.cause?.kind === "stack-item" &&
      event.cause.stackItemId === state.decision.stackItemId
    )
      return true;
  }
  return false;
}

const privateZones = new Set<GrandArchiveZone>(GRAND_ARCHIVE_PRIVATE_ZONES);

/** Tracking Information 3.1 applies to characteristics, not public facts
 * such as which player's hand received a card from memory. */
export function grandArchiveMoveExposesCharacteristics(
  state: GrandArchiveMatchState,
  object: GrandArchiveCardInstance,
  move: Extract<GrandArchiveProposedEvent, { type: "object-moved" }>,
  resolutionStart: number | undefined,
): boolean {
  return (
    !privateZones.has(move.from) ||
    !privateZones.has(move.to) ||
    (move.previousObject ?? object).facing === "face-up" ||
    move.entryFacing === "face-up" ||
    grandArchiveRevealedInResolution(state, move.previousObject ?? object, resolutionStart, move)
  );
}
