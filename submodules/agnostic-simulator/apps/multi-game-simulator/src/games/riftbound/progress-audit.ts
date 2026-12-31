import { createHash } from "node:crypto";
import type { GameState } from "@tcg/riftbound-engine";

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, entry]) => [key, canonical(entry)]),
    );
  return value;
}

/** Diagnostic only. The event journal can affect policy, so repeats require review.
 * Retains turn, RNG, IDs, priority, choices and every other native state field. */
export function auditMatchProgress(states: readonly GameState[]) {
  const seen = new Map<string, number>();
  const repeats: { firstRevision: number; revision: number; period: number }[] = [];
  const turns = new Map<number, number>();
  states.forEach((state, revision) => {
    const { events: _events, ...position } = state;
    const key = createHash("sha256")
      .update(JSON.stringify(canonical(position)))
      .digest("hex");
    const firstRevision = seen.get(key);
    if (firstRevision !== undefined)
      repeats.push({ firstRevision, revision, period: revision - firstRevision });
    else seen.set(key, revision);
    if (revision > 0) turns.set(state.turn, (turns.get(state.turn) ?? 0) + 1);
  });
  return {
    frames: states.length,
    repeats,
    longestTurns: [...turns]
      .map(([turn, actions]) => ({ turn, actions }))
      .sort((a, b) => b.actions - a.actions)
      .slice(0, 5),
  };
}
