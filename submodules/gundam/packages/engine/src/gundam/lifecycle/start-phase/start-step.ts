import type { LifecycleContext } from "../../../types/index.ts";
import type { GundamG } from "../../types.ts";
import { enqueueObserverTriggers } from "../../effects/pending-effects.ts";

/** CR 7-2-4-1. Evaluate the board after readying, before the turn draw. */
export function startStepOnEnter(ctx: LifecycleContext): void {
  const turnPlayer = ctx.framework.state.status.turnPlayer;
  if (!turnPlayer) return;
  enqueueObserverTriggers(
    ctx.G as GundamG,
    { type: "turnStarted", playerId: String(turnPlayer) },
    ctx.framework,
    undefined,
  );
}
