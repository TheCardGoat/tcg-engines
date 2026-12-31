import { animationSpeedScale, type AnimationSpeed } from "@tcg/simulator-runtime/animation";
import { AnimationScope } from "./animation-scope";
import { useEffect, useRef } from "react";
import type { DamageStrike } from "./effect-types";
import "./damage-strike-overlay.css";

/** Deal-damage motion: bolts fly from the acting card to every damaged target,
 * landing with an impact flash, the dealt amount, and the impact cue.
 * Sequencing is driven by Web Animations promises — no timers. */
export const LOCAL_DAMAGE_READ_MS = 1200;

export function DamageStrikeOverlay({
  strike,
  reduced,
  speed,
  onImpact,
  onStart,
  onError,
  onDone,
  signal,
}: {
  strike: DamageStrike | null;
  reduced: boolean;
  speed?: AnimationSpeed;
  signal?: AbortSignal;
  onImpact?: () => void;
  onStart?: () => void;
  onError?: (error: unknown) => void;
  onDone?: () => void;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const onImpactRef = useRef(onImpact);
  const onDoneRef = useRef(onDone);
  const onStartRef = useRef(onStart);
  const onErrorRef = useRef(onError);
  onStartRef.current = onStart;
  onErrorRef.current = onError;
  onImpactRef.current = onImpact;
  onDoneRef.current = onDone;

  useEffect(() => {
    if (!strike || signal?.aborted) return;
    const root = rootRef.current;
    if (!root) return;
    const scope = new AnimationScope();
    const abort = () => scope.cancel();
    signal?.addEventListener("abort", abort, { once: true });
    const scale = speed === undefined ? 1 : animationSpeedScale(speed);
    const groupFor = (index: number) =>
      strike.sequentialTargets ? (strike.targets[index]?.group ?? index) : 0;
    const groups = new Set(strike.targets.map((_, index) => groupFor(index)));
    const emitted = new Set<number>();
    const contact = (index: number) => {
      const group = groupFor(index);
      if (strike.localImpacts && emitted.has(group)) return;
      emitted.add(group);
      onImpactRef.current?.();
    };

    const fly = async (el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
      const animation = scope.animate(el, keyframes, {
        fill: "both",
        ...options,
        duration:
          typeof options.duration === "number" ? options.duration * scale : options.duration,
        delay: (options.delay ?? 0) * scale,
      });
      await animation.finished;
    };

    void scope
      .run(async () => {
        // StrictMode can dispose a newly mounted effect before its first frame.
        // Confirm this scope is live before emitting even an instant contact.
        await Promise.resolve();
        if (!scope.active) return;
        onStartRef.current?.();
        if (scale === 0) {
          for (let index = 0; index < (strike.sequentialTargets ? groups.size : 1); index++)
            onImpactRef.current?.();
          onDoneRef.current?.();
          return;
        }
        if (reduced && !strike.sequentialTargets) {
          onImpactRef.current?.();
          const done = scope.animate(root, [{ opacity: 1 }, { opacity: 0 }], {
            duration: 260 * scale,
            delay: 160 * scale,
            fill: "both",
          });
          await done.finished;
          if (scope.active) onDoneRef.current?.();
          return;
        }
        const flights: Promise<unknown>[] = [];
        strike.targets.forEach((target, index) => {
          const dx = target.x - (target.origin?.x ?? strike.fromX);
          const dy = target.y - (target.origin?.y ?? strike.fromY);
          const delay = strike.localImpacts ? 160 + groupFor(index) * 360 : 250 + index * 140;
          const trail = root.querySelector<HTMLSpanElement>(
            `.tcg-damage-trail[data-index="${index}"]`,
          );
          const bolt = root.querySelector<HTMLSpanElement>(
            `.tcg-damage-bolt[data-index="${index}"]`,
          );
          const impact = root.querySelector<HTMLSpanElement>(
            `.tcg-damage-impact[data-index="${index}"]`,
          );
          const number = root.querySelector<HTMLSpanElement>(
            `.tcg-damage-number[data-index="${index}"]`,
          );
          if (trail && !strike.localImpacts)
            flights.push(
              fly(
                trail,
                [
                  { scale: "0 1", opacity: 0.85 },
                  { scale: "1 1", opacity: 0.85, offset: 0.9 },
                  { scale: "1 1", opacity: 0 },
                ],
                { duration: 420, delay, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)", fill: "both" },
              ),
            );
          if (bolt)
            flights.push(
              fly(
                bolt,
                [
                  { transform: "translate(0, 0) scale(0.7)", opacity: 1 },
                  { transform: `translate(${dx}px, ${dy}px) scale(1.15)`, opacity: 0 },
                ],
                {
                  duration: strike.localImpacts ? (target.origin ? 160 : 1) : 420,
                  delay: strike.localImpacts && target.origin ? delay - 160 : delay,
                  fill: target.origin ? "none" : "both",
                  easing: "cubic-bezier(0.5, 0, 0.9, 0.6)",
                },
              ).then(async () => {
                if (!scope.active) return;
                contact(index);
                const batch: Promise<unknown>[] = [];
                if (reduced) {
                  const targetRoot = bolt.parentElement;
                  return targetRoot
                    ? fly(targetRoot, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 })
                    : undefined;
                }
                if (target.impactElement?.isConnected)
                  batch.push(
                    fly(
                      target.impactElement,
                      [
                        { translate: "0 0", filter: "brightness(1)" },
                        { translate: "0 -4px", filter: "brightness(1.4)", offset: 0.35 },
                        { translate: "0 0", filter: "brightness(1)" },
                      ],
                      { duration: 240, fill: "none" },
                    ),
                  );
                if (impact)
                  batch.push(
                    fly(
                      impact,
                      [
                        { opacity: 0, transform: "scale(0.35)" },
                        { opacity: 1, transform: "scale(1)", offset: 0.3 },
                        { opacity: 0, transform: "scale(1.9)" },
                      ],
                      { duration: 520, easing: "ease-out" },
                    ),
                  );
                if (number)
                  batch.push(
                    fly(
                      number,
                      [
                        { opacity: 0, transform: "translateY(10px) scale(0.8)" },
                        { opacity: 1, transform: "translateY(0) scale(1.12)", offset: 0.18 },
                        { opacity: 1, transform: "translateY(-5px) scale(1)", offset: 0.7 },
                        { opacity: 0, transform: "translateY(-26px) scale(1)" },
                      ],
                      {
                        duration: strike.sequentialTargets
                          ? 360
                          : strike.localImpacts
                            ? LOCAL_DAMAGE_READ_MS - 160
                            : 760,
                        easing: "ease-out",
                      },
                    ),
                  );
                await Promise.all(batch);
              }),
            );
        });
        await Promise.all(flights);
        if (scope.active) onDoneRef.current?.();
      })
      .catch((error: unknown) => {
        console.error("Presentation animation failed", error);
        onErrorRef.current?.(error);
        onDoneRef.current?.();
      });

    return () => {
      signal?.removeEventListener("abort", abort);
      scope.cancel();
    };
  }, [strike, reduced, speed, signal]);

  if (!strike) return null;
  return (
    <div
      className="tcg-damage-strike"
      ref={rootRef}
      data-reduced={reduced || undefined}
      aria-hidden
    >
      {strike.targets.map((target, index) => (
        <span
          key={`${strike.key}:${index}`}
          style={{ opacity: reduced && strike.sequentialTargets ? 0 : undefined }}
        >
          <span
            className="tcg-damage-trail"
            data-index={index}
            style={{
              left: strike.localImpacts ? target.x : strike.fromX,
              top: strike.localImpacts ? target.y : strike.fromY,
              width: strike.localImpacts
                ? 0
                : Math.hypot(target.x - strike.fromX, target.y - strike.fromY),
              transform: `rotate(${(Math.atan2(target.y - strike.fromY, target.x - strike.fromX) * 180) / Math.PI}deg)`,
            }}
          />
          <span
            className="tcg-damage-bolt"
            data-index={index}
            style={{
              left: target.origin?.x ?? (strike.localImpacts ? target.x : strike.fromX),
              top: target.origin?.y ?? (strike.localImpacts ? target.y : strike.fromY),
              opacity: target.origin ? 0 : undefined,
              visibility: strike.localImpacts && !target.origin ? "hidden" : undefined,
            }}
          />
          <span
            className="tcg-damage-impact"
            data-index={index}
            style={{ left: target.x, top: target.y }}
          />
          <span
            className="tcg-damage-number"
            data-index={index}
            style={{ left: target.x, top: target.y }}
          >
            {`−${target.amount}`}
          </span>
        </span>
      ))}
    </div>
  );
}
