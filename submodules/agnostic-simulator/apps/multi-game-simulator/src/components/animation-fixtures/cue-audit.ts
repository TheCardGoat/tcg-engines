import {
  observeSimulatorAudioDebug,
  type SimulatorAudioOnset,
} from "@tcg/simulator-presentation/audio/debug";

export const SYNC_TARGET_MS = 50;

export interface CueTarget {
  cue: string;
  /** Time relative to the start of this observation. */
  at: number | null;
  reference: "arrival" | "first frame" | "frame + offset" | "impact" | "cue callback";
}

interface CueStart {
  cue: string;
  at: number;
  clock: SimulatorAudioOnset["source"] | "callback";
}

export interface CueTiming extends CueTarget {
  clock: CueStart["clock"];
  onsetMs: number;
  driftMs: number | null;
}

export function observeCueStarts(started: number) {
  const starts: CueStart[] = [];
  const close = observeSimulatorAudioDebug(
    ({ label, payload, at, onset }) => {
      if (
        label !== "started" ||
        !payload ||
        typeof payload !== "object" ||
        !("cue" in payload) ||
        typeof payload.cue !== "string"
      )
        return;
      starts.push({
        cue: payload.cue,
        at: (onset && "at" in onset ? onset.at : at) - started,
        clock: onset?.source ?? "callback",
      });
    },
    { measureOnset: true },
  );
  return { starts, close };
}

// Match repetitions in order within a cue. Different cues may overlap. Comparing
// a sorted set of names alone loses the timing of every individual impact.
export function compareCues(
  targets: readonly CueTarget[],
  starts: readonly CueStart[],
  issues: string[],
) {
  const remaining = [...starts].sort((a, b) => a.at - b.at);
  const timings: CueTiming[] = [];
  for (const target of targets) {
    const index = remaining.findIndex(({ cue }) => cue === target.cue);
    if (index < 0) {
      issues.push("Missing sound " + target.cue);
      continue;
    }
    const start = remaining.splice(index, 1)[0]!;
    if (start.clock === "silent") {
      issues.push("Silent recording " + target.cue);
      continue;
    }
    timings.push({
      ...target,
      clock: start.clock,
      onsetMs: start.at,
      driftMs: target.at === null ? null : Math.round(start.at - target.at),
    });
  }
  for (const extra of remaining) issues.push("Unexpected sound " + extra.cue);
  return timings;
}

export function needsSyncReview(timing: CueTiming) {
  return (
    timing.driftMs !== null &&
    (Math.abs(timing.driftMs) >= SYNC_TARGET_MS || timing.clock === "callback")
  );
}
