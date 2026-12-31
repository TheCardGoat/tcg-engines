import type { GameState } from "@tcg/riftbound-engine";
import { decideRiftboundExpertBot } from "./practice";

/** Worker computation only; excludes transport, startup, pacing and presentation. */
export function timedExpertDecision(state: GameState) {
  const started = performance.now();
  const action = decideRiftboundExpertBot(state);
  return { action, durationMs: performance.now() - started };
}
