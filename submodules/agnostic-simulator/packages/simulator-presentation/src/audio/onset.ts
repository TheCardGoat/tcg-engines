export type SimulatorAudioOnset =
  | { readonly source: "output" | "render"; readonly at: number }
  | { readonly source: "silent" };

// Ignore codec noise below -60 dBFS. Scan only the selected sprite, in every
// channel, before gain. This measures the signal, not the listener's volume.
function firstSignal(buffer: AudioBuffer, seek: number, stop: number) {
  const start = Math.round(seek * buffer.sampleRate);
  const end = Math.min(buffer.length, Math.round(stop * buffer.sampleRate));
  let first = end;
  for (let channel = 0; channel < buffer.numberOfChannels && first > start; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = start; i < first; i++) {
      if (Math.abs(samples[i]) >= 0.001) {
        first = i;
        break;
      }
    }
  }
  return first === end ? undefined : (first - start) / buffer.sampleRate;
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object";
}

function nonnegative(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

/** Howler 2.2 exposes neither the decoded sprite nor its render start publicly.
 * Read the specific voice only for an opted-in diagnostic. A missing voice,
 * HTML playback or a library change leaves the original callback as evidence.
 */
export function measureOnset(
  sound: object,
  payload: unknown,
  now: number,
): SimulatorAudioOnset | undefined {
  if (!record(payload) || typeof payload.playbackId !== "number") return;
  if (!("_soundById" in sound) || typeof sound._soundById !== "function") return;
  try {
    const voice: unknown = sound._soundById(payload.playbackId);
    if (!record(voice) || !record(voice._node)) return;
    const { _playStart: start, _seek: seek, _stop: stop, _rate: rate } = voice;
    const source = voice._node.bufferSource;
    if (
      typeof AudioBufferSourceNode === "undefined" ||
      !(source instanceof AudioBufferSourceNode) ||
      !(source.context instanceof AudioContext) ||
      source.context.state !== "running" ||
      !source.buffer ||
      !nonnegative(start) ||
      !nonnegative(seek) ||
      !nonnegative(stop) ||
      !nonnegative(rate) ||
      stop <= seek ||
      rate <= 0
    )
      return;
    const ctx = source.context;
    const rendered = ctx.currentTime;
    const stamp = ctx.getOutputTimestamp?.();
    const offset = firstSignal(source.buffer, seek, stop);
    if (offset === undefined || voice._muted || voice._volume === 0) return { source: "silent" };
    const signal = start + offset / rate;
    // At startup and after resume some browsers supply a zero or stale pair.
    // In that case explicitly report render time, without guessing device latency.
    const { contextTime = 0, performanceTime = 0 } = stamp ?? {};
    if (
      contextTime > 0 &&
      contextTime <= rendered &&
      performanceTime > 0 &&
      performanceTime <= now &&
      now - performanceTime < 250
    ) {
      return { source: "output", at: performanceTime + (signal - contextTime) * 1000 };
    }
    return { source: "render", at: now + (signal - rendered) * 1000 };
  } catch {
    // A closing context or a retired voice must never disrupt playback.
    return;
  }
}
