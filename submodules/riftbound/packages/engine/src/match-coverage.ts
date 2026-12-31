import type { MatchState } from "./match.ts";
import type { PlayerId } from "./types.ts";

export interface MatchCoverage {
  playerAppearanceRequired: boolean;
}

type CoverageObservation =
  | { participant: PlayerId; onCamera: boolean; respectful: boolean }
  | {
      participant: "spectator";
      onCamera: boolean;
      respectful: boolean;
      recording: boolean;
      interferingWithMatch: boolean;
    };

/** 418.2–4. Tournament officials supply observations; any conduct penalty is a separate ruling. */
export function inspectMatchCoverage(state: MatchState, observation: CoverageObservation) {
  if (state.policy !== "tournament" || state.phase === "finished")
    throw Error("Choose an active tournament match");
  const issues: ("appearanceRequired" | "onCameraConduct" | "recordingInterference")[] = [];
  if (
    observation.participant !== "spectator" &&
    state.coverage?.playerAppearanceRequired &&
    !observation.onCamera
  )
    issues.push("appearanceRequired");
  if (observation.onCamera && !observation.respectful) issues.push("onCameraConduct");
  if (
    observation.participant === "spectator" &&
    observation.recording &&
    observation.interferingWithMatch
  )
    issues.push("recordingInterference");
  return issues;
}
