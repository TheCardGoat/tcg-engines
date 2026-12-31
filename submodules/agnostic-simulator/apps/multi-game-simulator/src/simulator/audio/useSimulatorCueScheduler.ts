import { useCallback, useEffect, useMemo, useRef } from "react";
import type { SimulatorAudioCueId } from "@tcg/protocol";
import { createAudioCueScheduler } from "@tcg/simulator-runtime/audio";
import type { CompiledAudioCue } from "@tcg/simulator-runtime/animation";
import { collectScheduledSimulatorAudioCues } from "@tcg/simulator-presentation/audio/scheduler";
import { simulatorOutputLatencyMs } from "@tcg/simulator-presentation/audio/sound-service";
import { simulatorAudioDebug } from "@tcg/simulator-presentation/audio/debug";

export function useSimulatorCueScheduler(
  playCue: (cue: SimulatorAudioCueId, permitted: () => boolean) => void,
  enabled = true,
) {
  // A timer can fire while its recording is still loading. Invalidate the
  // pending playback as well as future timers on a skip, mute or resync.
  const scheduler = useMemo(
    () => createAudioCueScheduler(playCue, () => enabled && !document.hidden),
    [enabled, playCue],
  );
  const latestPlanId = useRef<string | undefined>(undefined);
  const seenStepKeysRef = useRef<Set<string>>(new Set());

  const cancelScheduledCues = useCallback(() => {
    scheduler.cancelScheduled();
    seenStepKeysRef.current.clear();
    latestPlanId.current = undefined;
  }, [scheduler]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) cancelScheduledCues();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      cancelScheduledCues();
    };
  }, [cancelScheduledCues]);

  const scheduleAnimationSteps = useCallback(
    (steps: readonly CompiledAudioCue[]) => {
      const planId = steps.at(-1)?.planId;
      if (!planId) return;
      // Deduplicate repeated scheduling of the current plan without clearing
      // timers from earlier plans whose feedback is still playing.
      if (latestPlanId.current !== planId) {
        latestPlanId.current = planId;
        seenStepKeysRef.current.clear();
      }
      const scheduled = collectScheduledSimulatorAudioCues(
        steps,
        seenStepKeysRef.current,
        steps.some((step) => step.maxOutputLeadMs) ? simulatorOutputLatencyMs() : 0,
      );
      simulatorAudioDebug("scheduled", scheduled);
      for (const { cue, delayMs } of scheduled) {
        scheduler.play(cue, delayMs);
      }
    },
    [scheduler],
  );

  return { scheduleAnimationSteps, cancelScheduledCues };
}
