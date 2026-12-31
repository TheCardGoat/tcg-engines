/** Framework-independent delayed cues with guards for deferred asset loading. */
export function createAudioCueScheduler<Cue>(
  play: (cue: Cue, permitted: () => boolean) => void,
  enabled: () => boolean,
) {
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let disposed = false;
  let generation = 0;
  const cancelScheduled = () => {
    generation++;
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
  };
  return {
    play(cue: Cue, delayMs = 0) {
      if (disposed || !enabled()) return;
      const scheduledGeneration = generation;
      const permitted = () => !disposed && generation === scheduledGeneration && enabled();
      const timer = setTimeout(
        () => {
          timers.delete(timer);
          if (permitted()) play(cue, permitted);
        },
        Math.max(0, delayMs),
      );
      timers.add(timer);
    },
    cancelScheduled,
    dispose() {
      disposed = true;
      cancelScheduled();
    },
  };
}
