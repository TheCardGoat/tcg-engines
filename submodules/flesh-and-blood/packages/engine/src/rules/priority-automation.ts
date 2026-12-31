import { createFabLoopGuard } from "@tcg/flesh-and-blood-types";

import {
  getFabAutoPassPriorityCommand,
  type FabAutoPassPolicy,
  type FabAutoPassSource,
} from "./auto-pass.ts";

export interface FabAutomaticPriorityPass {
  readonly actorId: string;
  /** Bottom layer identifies the response window that was open before this pass. */
  readonly stackWindowId: string | null;
}

/**
 * Exhaustive seat-mode → auto-pass policy mapping. A future priority mode (for
 * example a typed-yield variant) breaks this switch until it decides its drain
 * policy here. A missing seat fails closed to always-hold.
 */
function autoPassPolicyForPriorityMode(
  mode: "auto-pass" | "always-hold" | "play-and-skip" | undefined,
): FabAutoPassPolicy {
  const seatedMode = mode ?? "always-hold";
  switch (seatedMode) {
    case "auto-pass":
      return { kind: "pass-only" };
    case "play-and-skip":
      return { kind: "own-skip" };
    case "always-hold":
      return { kind: "never" };
    default: {
      const exhaustive: never = seatedMode;
      return exhaustive;
    }
  }
}

/**
 * Resolve start- and end-phase layers and close response windows covered by the seat's
 * automation settings. These are internal authoritative transitions, never
 * client moves; every automatic pass rides the triggering command's receipt so
 * one accepted command still advances the state version exactly once.
 */
export function drainPriorityAutomation(
  runtime: FabAutoPassSource,
  passPriority: (
    actorId: string,
  ) => { readonly accepted: true } | { readonly accepted: false; readonly error: string },
): readonly FabAutomaticPriorityPass[] {
  const automaticPasses: FabAutomaticPriorityPass[] = [];
  const guard = createFabLoopGuard({ label: "runtime: priority automation drain" });
  while (true) {
    const state = runtime.getState();
    if (state.gameEnded || state.decision) break;
    const actorId = state.priority?.holderPlayerId;
    if (!actorId) break;
    // CR 4.2.1–4.2.2, 4.4.1–4.4.3: start and end layers resolve as if all
    // players passed. Only real decisions (including trigger order, targets
    // and optional effects) may interrupt this, even for an always-hold seat.
    const automaticPhase = state.phase === "start" || state.phase === "end";
    if (automaticPhase && state.rulesStack.length > 0) {
      // The fixed point runs the optional-trigger drain first. Let it record
      // the owner's accepted/declined trigger under its own log key.
      const top = state.rulesStack.at(-1);
      const automatic = top?.kind === "triggered" ? top.optionalTriggerAutomation : undefined;
      if (automatic?.autoPassWhileTop && automatic.ownerId === actorId) break;
    } else {
      // Opponent-trigger yields still apply for always-hold seats.
      const policy = autoPassPolicyForPriorityMode(
        state.automationPreferences[actorId]?.priorityMode,
      );
      if (!getFabAutoPassPriorityCommand(runtime, policy)) break;
    }

    guard.tick();
    const stackWindowId = state.rulesStack[0]?.layerId ?? null;
    const passResult = passPriority(actorId);
    if (!passResult.accepted) {
      // Automation is best-effort: a rejected pass (for example, a triggered
      // clash layer whose winner-owned optional prize has no pre-outcome
      // decision — see SUP020) must degrade to the manual window, not crash
      // the command receipt. The underlying rejection stays observable when a
      // human attempts the same pass.
      break;
    }
    automaticPasses.push({ actorId, stackWindowId });
  }
  return automaticPasses;
}
