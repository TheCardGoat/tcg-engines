import { measureOnset, type SimulatorAudioOnset } from "./onset";
export type { SimulatorAudioOnset } from "./onset";

const DEBUG_STORAGE_KEY = "tcg:audioDebug";
const DEBUG_QUERY_PARAM = "audioDebug";

export interface SimulatorAudioDebugEvent {
  readonly label: string;
  readonly payload: unknown;
  readonly at: number;
  /** First signal in the playing clip, on the same performance clock as at. */
  readonly onset?: SimulatorAudioOnset;
}
const observers = new Set<{
  notify: (event: SimulatorAudioDebugEvent) => void;
  measureOnset?: boolean;
}>();
/** Local fixture diagnostics only; subscribing never starts or replaces playback. */
export function observeSimulatorAudioDebug(
  observer: (event: SimulatorAudioDebugEvent) => void,
  options?: { measureOnset?: boolean },
): () => void {
  const subscription = { notify: observer, measureOnset: options?.measureOnset };
  observers.add(subscription);
  return () => {
    observers.delete(subscription);
  };
}

export function isSimulatorAudioDebugEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return (
      window.localStorage.getItem(DEBUG_STORAGE_KEY) === "1" ||
      new URLSearchParams(window.location.search).get(DEBUG_QUERY_PARAM) === "1"
    );
  } catch {
    return false;
  }
}

export function simulatorAudioDebug(label: string, payload: unknown, sound?: object): void {
  if (observers.size) {
    const event = { label, payload, at: performance.now() };
    let measured: SimulatorAudioDebugEvent | undefined;
    for (const observer of observers) {
      if (observer.measureOnset && sound) {
        measured ??= { ...event, onset: measureOnset(sound, payload, event.at) };
        observer.notify(measured);
      } else {
        observer.notify(event);
      }
    }
  }
  if (!isSimulatorAudioDebugEnabled()) return;
  console.debug(`[sim-audio] ${label}`, payload);
}
