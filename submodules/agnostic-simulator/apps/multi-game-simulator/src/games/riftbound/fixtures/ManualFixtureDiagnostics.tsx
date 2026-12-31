import { useEffect, useState } from "react";
import {
  observeSimulatorAudioDebug,
  type SimulatorAudioDebugEvent,
} from "@tcg/simulator-presentation/audio/debug";
import type { ManualBrowserFixture, ManualFixtureTransition } from "./manual-action-fixtures";
import { observeManualMotion, type ManualMotionEvent } from "../manual-motion-diagnostics";

export function useFixtureAudioEvidence(enabled: boolean) {
  const [events, setEvents] = useState<SimulatorAudioDebugEvent[]>([]);
  useEffect(
    () =>
      enabled
        ? observeSimulatorAudioDebug((event) => setEvents((prior) => [...prior.slice(-39), event]))
        : undefined,
    [enabled],
  );
  return events;
}
export function useFixtureMotionEvidence(enabled: boolean) {
  const [events, setEvents] = useState<ManualMotionEvent[]>([]);
  useEffect(
    () =>
      enabled
        ? observeManualMotion((event) => setEvents((prior) => [...prior.slice(-39), event]))
        : undefined,
    [enabled],
  );
  return events;
}
function audioDescription(event: SimulatorAudioDebugEvent) {
  const payload = event.payload;
  if (!payload || typeof payload !== "object") return event.label;
  const cue = Reflect.get(payload, "cue"),
    context = Reflect.get(payload, "contextState");
  const reason = Reflect.get(payload, "error") ?? Reflect.get(payload, "reason");
  return (
    event.label +
    " · " +
    (typeof cue === "string" ? cue : "") +
    (typeof context === "string" ? " · " + context : "") +
    (typeof reason === "string" ? " · " + reason : "")
  );
}
export function ManualFixtureDiagnostics({
  fixture,
  transitions,
  audio,
  motionEvents,
  projectedState,
}: {
  fixture: ManualBrowserFixture;
  transitions: ManualFixtureTransition[];
  audio: SimulatorAudioDebugEvent[];
  motionEvents: ManualMotionEvent[];
  projectedState: string;
}) {
  const observed = transitions.some((t) => t.matched);
  return (
    <section className="riftbound-fixture-diagnostics" aria-label="Fixture evidence">
      <strong>{observed ? "Matching command observed" : "Awaiting player input"}</strong>
      <p>
        Motion to inspect: {fixture.motion}. A command match does not certify visual or audio
        quality.
      </p>
      <p>Expected cues: {fixture.sound.length ? fixture.sound.join(", ") : "No mandatory cue"}.</p>
      <ol aria-label="Accepted fixture commands">
        {transitions.map((t, i) => (
          <li key={i}>
            {t.actor} · {t.action} · {t.matched ? "matches case" : "setup/other input"} · integrity
            OK
          </li>
        ))}
      </ol>
      <ol aria-label="Actual audio events">
        {audio.map((event, i) => (
          <li key={i}>{audioDescription(event)}</li>
        ))}
      </ol>
      <ol aria-label="Actual motion events">
        {motionEvents.map((event, i) => (
          <li key={i}>
            {event.kind} · {event.phase} · {event.id}
          </li>
        ))}
      </ol>
      <details>
        <summary>Projected fixture state</summary>
        <pre data-testid="riftbound-fixture-state">{projectedState}</pre>
      </details>
      <p>
        “started” comes from the real Howler play event; “played” is the request.
        Muted/suspended/unavailable are distinct. These diagnostics never play an extra test sound.
      </p>
    </section>
  );
}
