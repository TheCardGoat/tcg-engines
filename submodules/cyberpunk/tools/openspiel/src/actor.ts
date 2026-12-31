import { LocalEngine } from "@tcg/cyberpunk-engine";
import type { BridgePlayer } from "./protocol.ts";

/** The engine's branded player id, derived structurally (no deep import). */
export type EnginePlayerId = Parameters<LocalEngine["getPrompt"]>[0];

/**
 * Who can act right now? Mirrors the automation harness's `pickActiveAi`:
 * the engine's effective active player first, then the rival seat — the first
 * whose prompt is actionable ("action" or "choice"). Null when the engine is
 * wedged (no actionable prompt on either seat); the adapter converts that to
 * a deterministic concession like the in-house harness does.
 */
export function actorOfEngine(engine: LocalEngine): BridgePlayer | null {
  const effective = engine.getEffectiveActivePlayerId();
  const candidates: string[] = [];
  if (effective) candidates.push(effective);
  const fallback = effective ? (effective === "p1" ? "p2" : "p1") : "p1";
  if (!candidates.includes(fallback)) candidates.push(fallback);
  for (const candidate of candidates) {
    const prompt = engine.getPrompt(candidate as EnginePlayerId);
    if (prompt.status === "action" || prompt.status === "choice") {
      return candidate as BridgePlayer;
    }
  }
  return null;
}

export const opponentOf = (player: BridgePlayer): BridgePlayer => (player === "p1" ? "p2" : "p1");
