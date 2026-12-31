import { useEffect, useRef, type ReactNode } from "react";
import { animationSpeedScale, type AnimationSpeed } from "@tcg/simulator-runtime/animation";
import type { SimulatorAudioCueId } from "@tcg/protocol";
import { AnimationScope } from "./animation-scope";
import { ACTION_PRESENTATIONS, type PresentedAction } from "./action-recipes";
import { playActionFeedback } from "./action-feedback-motion";
import "./action-feedback.css";

export interface ActionFeedback {
  id: string;
  action: PresentedAction;
  origin?: { x: number; y: number };
  label?: string;
  value?: { from: number; to: number; x: number; y: number };
  rect: { left: number; top: number; width: number; height: number };
}

/** Public, accepted outcomes only. The caller owns projection and anchors. */
export function ActionFeedbackOverlay({
  entries,
  markerIcon,
  speed,
  reduced,
  onCue,
  onStart,
  onDone,
  onError,
  signal,
}: {
  entries: readonly ActionFeedback[];
  markerIcon?: (entry: ActionFeedback) => ReactNode;
  speed: AnimationSpeed;
  reduced: boolean;
  onCue: (cue: SimulatorAudioCueId, eventId: string) => void;
  onStart?: () => void;
  onDone?: () => void;
  onError?: (error: unknown) => void;
  signal?: AbortSignal;
}) {
  const root = useRef<HTMLDivElement>(null);
  const sounded = useRef(new Set<string>());
  const callbacks = useRef({ onCue, onStart, onDone, onError });
  callbacks.current = { onCue, onStart, onDone, onError };
  useEffect(() => {
    if (!entries.length || !root.current || signal?.aborted) return;
    const elements = Array.from(root.current.children);
    const scope = new AnimationScope();
    const cancel = () => scope.cancel();
    signal?.addEventListener("abort", cancel, { once: true });
    void scope
      .run(async () => {
        callbacks.current.onStart?.();
        // Preserve repeated actions and engine order instead of deduplicating cue names.
        for (const [index, entry] of entries.entries()) {
          if (!scope.active) return;
          const group = elements[index] as HTMLElement;
          group.hidden = false;
          const scale = animationSpeedScale(speed);
          const flight = group.querySelector("[data-flight]");
          if (flight && entry.origin && scale && !reduced) {
            const x = entry.value?.x ?? entry.rect.left + entry.rect.width / 2;
            const y = entry.value?.y ?? entry.rect.top + entry.rect.height / 2;
            await scope.animate(
              flight,
              [
                { opacity: 1 },
                {
                  opacity: 1,
                  transform: `translate(${x - entry.origin.x}px, ${y - entry.origin.y}px)`,
                },
              ],
              {
                duration:
                  (entry.action === "buff" || entry.action === "debuff" ? 560 : 380) * scale,
                easing: "ease-in-out",
                fill: "none",
              },
            ).finished;
          }
          const contact = () => {
            if (sounded.current.has(entry.id)) return;
            sounded.current.add(entry.id);
            const number = group.querySelector<HTMLElement>("[data-feedback-value]");
            if (number && entry.value) {
              number.textContent = String(entry.value.to);
              if (scale && !reduced)
                scope.animate(number, [{ scale: "1.35" }, { scale: "1" }], {
                  duration: 240 * scale,
                });
            }
            callbacks.current.onCue(ACTION_PRESENTATIONS[entry.action].cue, entry.id);
          };
          if (flight && scale && !reduced) contact();
          await playActionFeedback(
            scope,
            group.lastElementChild!,
            entry.action,
            { speed, reduced },
            contact,
          );
          group.hidden = true;
        }
        if (scope.active) callbacks.current.onDone?.();
      })
      .catch((error: unknown) => callbacks.current.onError?.(error));
    return () => {
      signal?.removeEventListener("abort", cancel);
      scope.cancel();
    };
  }, [entries, speed, reduced, signal]);
  return (
    <div
      ref={root}
      className="tcg-action-feedback"
      data-focus={entries.some((entry) => entry.origin || entry.action === "counter") || undefined}
      aria-hidden="true"
    >
      {entries.map((entry) => {
        const x = entry.value?.x ?? entry.rect.left + entry.rect.width / 2;
        const y = entry.value?.y ?? entry.rect.top + entry.rect.height / 2;
        return (
          <div key={entry.id} hidden data-action={entry.action}>
            {entry.origin && !reduced && speed !== "off" && (
              <div
                className="tcg-feedback-path"
                style={{ left: entry.origin.x, top: entry.origin.y }}
              >
                <span
                  className="tcg-feedback-arrow"
                  style={{
                    width: Math.hypot(x - entry.origin.x, y - entry.origin.y),
                    transform: `rotate(${Math.atan2(y - entry.origin.y, x - entry.origin.x)}rad)`,
                  }}
                />
                <b data-flight>
                  {markerIcon?.(entry)}
                  {entry.label ?? "◆"}
                </b>
              </div>
            )}
            {entry.value && (
              <b className="tcg-feedback-value" data-feedback-value style={{ left: x, top: y }}>
                {entry.value.from}
              </b>
            )}
            <div
              className="tcg-action-feedback-edge"
              data-action={entry.action}
              data-recipe={ACTION_PRESENTATIONS[entry.action].recipe}
              style={entry.rect}
            />
          </div>
        );
      })}
    </div>
  );
}
