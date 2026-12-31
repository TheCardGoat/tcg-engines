import { applyAction, suggestedActions, type Action, type GameState } from "@tcg/riftbound-engine";
import { riftboundDecider } from "./practice";

/** Bounded one-action suggestion check. searchComplete means that stream was
 * exhausted, not that every legal action was covered. Does not cover wins
 * needing payment, targets or replies. A returned winning command is native proof. */
export function auditImmediateWin(state: GameState, selected: Action, limit = 256) {
  const { complete, ...result } = scanSuggestions(state, selected, limit);
  return { ...result, searchComplete: complete, coverage: "suggested-actions-only" as const };
}

function scanSuggestions(state: GameState, selected: Action, limit: number) {
  if (!Number.isSafeInteger(limit) || limit < 1)
    throw new Error("Positive candidate limit required");
  const player = riftboundDecider(state);
  const actual = applyAction(state, player, selected);
  if (!actual.ok) return { checked: 0, complete: false, invalid: actual.error };
  if (actual.state.winner === player) return { checked: 0, complete: true };
  let checked = 0;
  for (const action of suggestedActions(state, player)) {
    if (checked === limit) return { checked, complete: false };
    checked++;
    const result = applyAction(state, player, action);
    if (result.ok && result.state.winner === player)
      return { checked, complete: true, missedWin: action };
  }
  return { checked, complete: true };
}
