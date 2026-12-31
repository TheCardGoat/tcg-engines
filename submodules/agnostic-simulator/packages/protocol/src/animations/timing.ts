import type { AnimationStepV2 } from "./steps.js";

/**
 * Authoring milliseconds, before the player's speed is applied. Plan builders
 * need these values to sequence steps and contact cues on the same timeline.
 * Browser renderers use cardMotionMs or the compiled plan, never the raw value.
 */
export const CARD_MOTION = {
  transfer: 560,
  entrance: 800,
  flip: 714,
  tap: 286,
  stagger: 100,
  staggerCap: 500,
  settle: 80,
  layout: 240,
  feedback: 800,
  result: 1200,
  // Local reordering travels less distance than a cross-zone transfer.
  reposition: 429,
  control: 157,
  panel: 286,
} as const;

export function resolveDurationMs(step: AnimationStepV2): number {
  if (step.durationMs !== undefined) return step.durationMs;
  switch (step.type) {
    case "entityTransfer":
      return CARD_MOTION.transfer;
    case "entityStateChange":
      if (step.change === "orientation") return CARD_MOTION.tap;
      if (step.change === "face") return CARD_MOTION.flip;
      return CARD_MOTION.transfer;
    case "hold":
      // Hold duration is schema-required and therefore handled by the early
      // return above. Keep a finite defensive fallback for unvalidated input.
      return CARD_MOTION.transfer;
    case "emphasize":
    case "phaseChange":
    case "effect":
    case "combat":
    case "valueDelta":
    case "randomization":
    case "comparison":
      return CARD_MOTION.feedback;
    case "gameResult":
      return CARD_MOTION.result;
  }
}
