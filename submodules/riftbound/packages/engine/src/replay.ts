import type { Action, GameConfig, GameState, PlayerId } from "./types.ts";
import { createGame } from "./setup.ts";
import { applyAction, applyLegacyHistoryAction } from "./reducer.ts";
export interface RecordedAction {
  player: PlayerId;
  action: Action;
}
/** Full replays contain private choices; use projectGame for player-facing snapshots. */
export function replayGame(config: GameConfig, actions: readonly RecordedAction[]): GameState {
  return replay(config, actions, applyAction);
}

/** Reconstruct the old checksum shape while applying the current legality checks. */
export function replayLegacyHostedGame(
  config: GameConfig,
  actions: readonly RecordedAction[],
): GameState {
  const state = replay(config, actions, applyLegacyHistoryAction);
  delete state.standardPolicy;
  if (state.suspendedAction) delete state.suspendedAction.checkpoint.standardPolicy;
  return state;
}

function replay(
  config: GameConfig,
  actions: readonly RecordedAction[],
  apply: typeof applyAction,
): GameState {
  let state = createGame(config);
  for (const [index, entry] of actions.entries()) {
    const result = apply(state, entry.player, entry.action);
    if (!result.ok) throw new Error(`Replay action ${index + 1}: ${result.error}`);
    state = result.state;
  }
  return state;
}
