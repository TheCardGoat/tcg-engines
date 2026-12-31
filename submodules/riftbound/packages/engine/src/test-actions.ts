import { suggestedActions } from "./actions.ts";
import type { Action, GameState, PlayerId } from "./types.ts";

/** Search the lazy action stream without enumerating the remaining suggestions. */
export function findSuggestedAction<T extends Action>(
  state: GameState,
  player: PlayerId,
  predicate: (action: Action) => action is T,
): T | undefined;
export function findSuggestedAction(
  state: GameState,
  player: PlayerId,
  predicate: (action: Action) => unknown,
): Action | undefined;
export function findSuggestedAction(
  state: GameState,
  player: PlayerId,
  predicate: (action: Action) => unknown,
): Action | undefined {
  for (const action of suggestedActions(state, player)) {
    if (predicate(action)) return action;
  }
}

export function hasSuggestedAction(
  state: GameState,
  player: PlayerId,
  predicate: (action: Action) => unknown,
): boolean {
  return findSuggestedAction(state, player, predicate) !== undefined;
}
