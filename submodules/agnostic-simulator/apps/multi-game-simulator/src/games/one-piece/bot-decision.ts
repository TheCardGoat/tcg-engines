import { resolveBotPromptCommand } from "@tcg/op-engine";
import * as engine from "@tcg/op-engine/practice-st01";

export interface OnePieceBotInput {
  state: engine.MatchState;
}

/** A response can belong to the defender while the attacker still owns the turn. */
export function practiceDecisionSeat(state: engine.MatchState) {
  const pending = state.promptQueue.find((prompt) => prompt.status === "pending");
  if (pending) return pending.seat;
  if (state.status === "setup") {
    // Both seats can be eligible. The first player decides their opening
    // hand first (CR 5-2-1-6). Conceding alone never requires a handoff.
    const first = state.config.firstPlayer;
    return engine.getLegalCommands(state, first).some((move) => move.type !== "concede")
      ? first
      : first === "south"
        ? "north"
        : "south";
  }
  return state.activeSeat;
}

export function decideOnePieceBot({ state }: OnePieceBotInput) {
  const pending = state.promptQueue.find((prompt) => prompt.status === "pending");
  if (pending) {
    return { command: pending.seat === "north" ? resolveBotPromptCommand(state, pending) : null };
  }
  const legal = engine.getLegalCommands(state, "north");
  const command =
    state.status === "setup"
      ? engine.passOnlyStrategy(state, "north", legal)
      : (engine.greedyStrategy(state, "north", legal) ??
        engine.passOnlyStrategy(state, "north", legal));
  return { command };
}
