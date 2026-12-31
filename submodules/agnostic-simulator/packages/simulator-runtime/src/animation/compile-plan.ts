import { CARD_MOTION, resolveDurationMs } from "@tcg/protocol/animations/timing";
import type {
  AnimationPlanV2,
  AnimationStepV2,
  SimulatorAudioCueId,
} from "@tcg/protocol/animations";

export type AnimationSpeed = "off" | "fast" | "normal" | "slow";

export interface CompiledAnimationStep {
  readonly step: AnimationStepV2;
  readonly startAtMs: number;
  readonly durationMs: number;
  readonly audioStartAtMs?: number;
  readonly endAtMs: number;
}

export interface CompiledAudioCue {
  readonly planId: string;
  readonly stepId: string;
  readonly cue: SimulatorAudioCueId;
  readonly startAtMs: number;
  /** Only ordinary card landings can start earlier to cover device latency. */
  readonly maxOutputLeadMs?: number;
}

export interface CompiledAnimationPlan {
  readonly id: string;
  readonly steps: readonly CompiledAnimationStep[];
  readonly audioCues: readonly CompiledAudioCue[];
  readonly primaryDurationMs: number;
  /** Time during which commands must wait for state-changing presentation to settle. */
  readonly interactionBlockingDurationMs: number;
  readonly reflowDurationMs: number;
}

export { CARD_MOTION };

/** A routine flight reaches contact before the final settle. Staged moves can
 * specify their own contact offset, including an explicit launch cue at zero. */
export const CARD_TRANSFER_LANDING_PROGRESS = 0.9;
export const CARD_TRANSFER_EASE: [number, number, number, number] = [1 / 3, 0, 2 / 3, 1];

function isAutomaticLanding(step: AnimationStepV2) {
  return (
    step.type === "entityTransfer" &&
    step.audioCue === "card.play" &&
    step.audioOffsetMs === undefined &&
    step.destinationPresentation !== "underlay"
  );
}

// The last 8% of smoothstep travel covers less than 2% of the distance.
// Start the automatic landing sound as the card enters this final ease-out.
// Long authored flights must still make contact close to the destination.
function playContactMs(durationMs: number) {
  const landingMs = durationMs * CARD_TRANSFER_LANDING_PROGRESS;
  return Math.round(landingMs - Math.min(landingMs * 0.08, 40));
}

/** For real-time renderers. Protocol steps get this scaling in compileAnimationPlan. */
export function cardMotionMs(kind: keyof typeof CARD_MOTION, speed: AnimationSpeed) {
  return Math.round(CARD_MOTION[kind] * animationSpeedScale(speed));
}

/** Limit the wait for parallel batches. Ordered reveals use their authored beats. */
export function cardStaggerMs(index: number, speed: AnimationSpeed): number {
  return Math.min(
    Math.max(0, index) * cardMotionMs("stagger", speed),
    cardMotionMs("staggerCap", speed),
  );
}

/** Scale choreography already expressed in normal-speed milliseconds exactly once. */
export function normalMotionScale(speed: AnimationSpeed): number {
  return animationSpeedScale(speed) / animationSpeedScale("normal");
}

export const DEFAULT_REFLOW_DURATION_MS = CARD_MOTION.layout;

export function compileAnimationPlan(
  plan: AnimationPlanV2,
  speed: AnimationSpeed = "normal",
  reducedMotion = false,
  layoutDurationMs: number = DEFAULT_REFLOW_DURATION_MS,
): CompiledAnimationPlan {
  const scale = reducedMotion ? 0 : animationSpeedScale(speed);
  const steps = plan.steps.map((step) => {
    const startAtMs = Math.round((step.startAtMs ?? 0) * scale);
    const unscaledDurationMs = resolveDurationMs(step);
    const durationMs = Math.round(unscaledDurationMs * scale);
    const endAtMs = startAtMs + durationMs;
    let offsetMs = 0;
    if (step.audioOffsetMs !== undefined) {
      offsetMs = Math.round(Math.min(step.audioOffsetMs, unscaledDurationMs) * scale);
    } else if (step.type === "entityTransfer" && step.audioCue === "card.play") {
      offsetMs = isAutomaticLanding(step) ? playContactMs(durationMs) : durationMs;
    }
    const audioStartAtMs = startAtMs + offsetMs;
    return { step, startAtMs, durationMs, endAtMs, audioStartAtMs };
  });
  const primaryDurationMs = steps.reduce((latest, step) => Math.max(latest, step.endAtMs), 0);
  const interactionBlockingDurationMs = steps.reduce(
    (latest, step) => (step.step.type === "phaseChange" ? latest : Math.max(latest, step.endAtMs)),
    0,
  );
  const hasSpatialStep = steps.some(({ step }) => step.type === "entityTransfer");
  const reflowDurationMs =
    scale === 0 || !hasSpatialStep ? 0 : Math.round(layoutDurationMs * scale);

  return {
    id: plan.id,
    steps,
    audioCues: steps.flatMap(({ step, durationMs, audioStartAtMs }) =>
      step.audioCue
        ? [
            {
              planId: plan.id,
              stepId: step.id,
              cue: step.audioCue,
              startAtMs: audioStartAtMs,
              // Never anticipate more than the settle portion of a short move
              // or two frames at 60 Hz on a high-latency output device.
              ...(durationMs > 0 && isAutomaticLanding(step)
                ? { maxOutputLeadMs: Math.min(33, Math.round(durationMs * 0.1)) }
                : {}),
            },
          ]
        : [],
    ),
    primaryDurationMs,
    interactionBlockingDurationMs,
    reflowDurationMs,
  };
}

export function animationSpeedScale(speed: AnimationSpeed): number {
  switch (speed) {
    case "off":
      return 0;
    case "fast":
      return 0.35;
    case "normal":
      return 0.7;
    case "slow":
      return 1.1;
  }
}
