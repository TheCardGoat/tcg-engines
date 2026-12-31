import {
  applyAction,
  paymentActionDrafts,
  planRunePayment,
  type GameState,
  type PlayerId,
} from "@tcg/riftbound-engine";

export type RiftboundActionState = "available" | "unavailable" | "pending";
export interface CardAvailability {
  available: string[];
  uncertain: string[];
}

/** Positive cues come from native commands, including a complete rune payment plan. */
export function cardAvailability(
  state: GameState,
  maxActions = 4096,
  viewerId: PlayerId = "p1",
): CardAvailability {
  const available = new Set<string>();
  const uncertain = new Set<string>();
  if (state.winner || state.phase !== "main" || state.prompt || state.priority !== viewerId)
    return { available: [], uncertain: [] };
  let probes = 0;
  for (const action of paymentActionDrafts(state, viewerId)) {
    if (++probes > maxActions) {
      // An incomplete search must not label an untested card as unavailable.
      for (const card of Object.values(state.cards))
        if (card.controller === viewerId && !["deck", "runeDeck"].includes(card.zone))
          uncertain.add(card.id);
      state.battlefields.forEach((field) => uncertain.add(field.id));
      break;
    }
    const ids = action.type === "move" ? action.cards : "card" in action ? [action.card] : [];
    if (!ids.length || ids.every((id) => available.has(id))) continue;
    if (action.type === "play" || action.type === "activate" || action.type === "hide") {
      const plan = planRunePayment(state, viewerId, action);
      if (plan.status === "ready") ids.forEach((id) => available.add(id));
      else if (plan.status === "incomplete") ids.forEach((id) => uncertain.add(id));
    } else if (applyAction(state, viewerId, action).ok) ids.forEach((id) => available.add(id));
  }
  return {
    available: [...available],
    uncertain: [...uncertain].filter((id) => !available.has(id)),
  };
}

export function actionStateDescription(state: RiftboundActionState | undefined, hand = false) {
  if (state === "available")
    return hand
      ? "Playable. Click or drag to play."
      : "Action available. Click to choose an action.";
  if (state === "unavailable")
    return hand
      ? "Cannot play now. Click to inspect."
      : "No action available now. Click to inspect.";
  return undefined;
}
