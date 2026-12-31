import { applyPriorityActions, priorityWindow, type GameState } from "@tcg/riftbound-engine";

/** An arranged position can already be waiting on an automatic pass at mount. */
export function settleFixturePriority(state: GameState): GameState {
  if (!priorityWindow(state, state.priority).autoPass) return state;
  const result = applyPriorityActions(state, state.priority, [{ type: "pass" }]);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}
