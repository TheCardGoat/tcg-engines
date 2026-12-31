import { isStateVersion } from "@tcg/shared/game-engine";
import type { EngineEvent, MatchSeat, MatchState } from "@tcg/op-engine";

export interface OnePieceUndoCheckpoint {
  actorId: string;
  moveId: string;
  state: MatchState;
  stateVersion: number;
}

export interface OnePieceUndoState {
  checkpoints: OnePieceUndoCheckpoint[];
  turnStart: OnePieceUndoCheckpoint | null;
  /** State version at the clean start of this main phase, or null after a barrier. */
  turnStartStateID: number | null;
}

/** A secret-area change or private engine event may reveal information that an undo cannot hide. */
export function hasOnePieceUndoBarrier(
  before: MatchState,
  after: MatchState,
  events: readonly EngineEvent[],
): boolean {
  if (events.some((event) => event.visibility !== "public")) return true;
  for (const seat of ["south", "north"] as const satisfies readonly MatchSeat[]) {
    const previous = before.players[seat];
    const next = after.players[seat];
    if (!sameCardOrder(previous.deck, next.deck) || !sameCardOrder(previous.life, next.life)) {
      return true;
    }
  }
  return false;
}

function sameCardOrder(before: readonly string[], after: readonly string[]): boolean {
  return before.length === after.length && before.every((cardId, index) => cardId === after[index]);
}

export function readOnePieceUndoState(metadata: unknown): OnePieceUndoState {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return { checkpoints: [], turnStart: null, turnStartStateID: null };
  }
  const value = metadata as Record<string, unknown>;
  const checkpoints = Array.isArray(value.undoCheckpoints)
    ? value.undoCheckpoints.map(readCheckpoint).filter((entry) => entry !== null)
    : [];
  const turnStart = readCheckpoint(value.turnStartCheckpoint);
  const turnStartStateID = isStateVersion(value.turnStartStateID) ? value.turnStartStateID : null;
  return { checkpoints, turnStart, turnStartStateID };
}

function readCheckpoint(value: unknown): OnePieceUndoCheckpoint | null {
  if (!isCheckpoint(value)) return null;
  // Older checkpoints used the native allocator as their revision.
  const stateVersion = value.stateVersion ?? value.state.idCounter;
  return isStateVersion(stateVersion) ? { ...value, stateVersion } : null;
}

function isCheckpoint(
  value: unknown,
): value is Omit<OnePieceUndoCheckpoint, "stateVersion"> & { stateVersion?: unknown } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (typeof record.actorId !== "string" || typeof record.moveId !== "string") return false;
  if (!record.state || typeof record.state !== "object" || Array.isArray(record.state))
    return false;
  const state = record.state as Record<string, unknown>;
  return (
    state.status === "active" &&
    state.phase === "main" &&
    (state.activeSeat === "south" || state.activeSeat === "north") &&
    typeof state.turnNumber === "number" &&
    typeof state.idCounter === "number" &&
    Boolean(state.players)
  );
}
