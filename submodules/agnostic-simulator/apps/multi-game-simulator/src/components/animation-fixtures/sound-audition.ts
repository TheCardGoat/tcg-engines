import { SimulatorAudioCueIdSchema } from "@tcg/protocol/animations";
import { observeSimulatorAudioDebug } from "@tcg/simulator-presentation/audio/debug";
import { casinoVariants } from "@tcg/simulator-presentation/audio/kenney";
import { type SimulatorSoundPackId } from "@tcg/simulator-presentation/audio/sound-packs";
import {
  auditionSimulatorSound,
  type SimulatorSoundId,
  type SimulatorSoundVariants,
} from "@tcg/simulator-presentation/audio/sound-service";

export const SOUND_CUES: readonly SimulatorSoundId[] = [
  ...SimulatorAudioCueIdSchema.options,
  "attention.reminder",
];

export type SoundResult = {
  status: "started" | "fallback" | "suppressed" | "error" | "timeout";
  detail: string;
  latencyMs?: number;
  clock?: "output" | "render" | "callback";
};

export function sampleCount(pack: SimulatorSoundPackId, cue: SimulatorSoundId) {
  const variants: SimulatorSoundVariants = casinoVariants;
  return pack === "kenney-casino" || pack === "kenney-sci-fi" ? (variants[cue]?.length ?? 1) : 1;
}

// Do not accept unrelated playback, a request to play, or a stale callback as evidence.
let nextRequestId = 0;
const START_TIMEOUT_MS = 5000;
const END_TIMEOUT_MS = 8000;

export function auditionSample(
  cue: SimulatorSoundId,
  signal: AbortSignal,
  onStarted: (result: SoundResult) => void,
): Promise<SoundResult | undefined> {
  if (signal.aborted) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    const voice = new AbortController();
    const requestId = ++nextRequestId;
    const start = performance.now();
    let result: SoundResult | undefined;
    const cancel = () => finish(undefined);
    function finish(outcome: SoundResult | undefined) {
      clearTimeout(timer);
      unsubscribe();
      signal.removeEventListener("abort", cancel);
      voice.abort();
      resolve(outcome);
    }
    let timer = setTimeout(
      () => finish({ status: "timeout", detail: "No playback callback in 5 s" }),
      START_TIMEOUT_MS,
    );
    const unsubscribe = observeSimulatorAudioDebug(
      ({ label, payload, at, onset }) => {
        if (
          !payload ||
          typeof payload !== "object" ||
          !("requestId" in payload) ||
          payload.requestId !== requestId ||
          !("cue" in payload) ||
          payload.cue !== cue
        )
          return;
        if (label === "started") {
          if (onset?.source === "silent") {
            finish({ status: "error", detail: "No signal in the decoded recording" });
            return;
          }
          const recording =
            "assetUrl" in payload && typeof payload.assetUrl === "string"
              ? payload.assetUrl.split("/").at(-1)
              : undefined;
          result = {
            status: "fallback" in payload && payload.fallback === true ? "fallback" : "started",
            detail: recording || "Generated",
            latencyMs: Math.max(0, Math.round((onset?.at ?? at) - start)),
            clock: onset?.source ?? "callback",
          };
          onStarted(result);
          // Wait for the real clip end so long recordings do not overlap.
          clearTimeout(timer);
          timer = setTimeout(
            () => finish({ status: "timeout", detail: "No end callback in 8 s" }),
            END_TIMEOUT_MS,
          );
        } else if (label === "ended" && result) {
          finish(result);
        } else if (label === "suppressed" || label === "unavailable") {
          const reason =
            "reason" in payload && typeof payload.reason === "string"
              ? payload.reason.replaceAll("-", " ")
              : "No audio available";
          finish({ status: label === "suppressed" ? "suppressed" : "error", detail: reason });
        }
      },
      { measureOnset: true },
    );
    signal.addEventListener("abort", cancel, { once: true });
    try {
      auditionSimulatorSound(cue, { signal: voice.signal, requestId });
    } catch (error) {
      finish({
        status: "error",
        detail: error instanceof Error ? error.message : "Player unavailable",
      });
    }
  });
}

// Sample the live rotation in order. A skipped recording must not be reported
// as complete variant coverage simply because a healthy alternative played.
export async function auditionCue(
  cue: SimulatorSoundId,
  count: number,
  signal: AbortSignal,
  report: (result: SoundResult) => void,
) {
  const samples = new Set<string>();
  let slowest: SoundResult | undefined;
  for (let index = 0; index < count; index++) {
    const result = await auditionSample(cue, signal, (started) => {
      samples.add(started.detail);
      if (!slowest || (started.latencyMs ?? 0) > (slowest.latencyMs ?? 0)) slowest = started;
      if (count === 1 || index === count - 1)
        report({
          ...slowest,
          detail: [...samples].join(", "),
          status: samples.size < count ? "fallback" : started.status,
        });
    });
    if (!result || signal.aborted) return;
    if (result.status !== "started") {
      report(result);
      return;
    }
  }
}
