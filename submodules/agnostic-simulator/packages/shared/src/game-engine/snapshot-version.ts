import type { EngineSnapshot } from "./types.js";

export function isStateVersion(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

/** All persistence paths use the same precedence for adapter-owned version fields. */
export function stateVersionFromSnapshot(snapshot: Pick<EngineSnapshot, "state">): number {
  const state = snapshot.state;
  if (state && typeof state === "object" && !Array.isArray(state)) {
    const ctx = "ctx" in state ? state.ctx : undefined;
    if (ctx && typeof ctx === "object" && !Array.isArray(ctx)) {
      if ("_stateID" in ctx && isStateVersion(ctx._stateID)) return ctx._stateID;
      if ("stateID" in ctx && isStateVersion(ctx.stateID)) return ctx.stateID;
    }
    if ("stateID" in state && isStateVersion(state.stateID)) return state.stateID;
    if ("stateVersion" in state && isStateVersion(state.stateVersion)) return state.stateVersion;
  }
  throw new Error("Server-authoritative state snapshot has no valid state version.");
}
