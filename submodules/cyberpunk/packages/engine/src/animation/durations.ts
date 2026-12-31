import { CARD_MOTION } from "@tcg/protocol/animations/timing";

// Sequence in authoring milliseconds. The simulator applies playback speed once
// to the complete plan, including holds, parallel steps and contact sounds.
export const ANIMATION_DURATIONS_MS = {
  cardMove: CARD_MOTION.transfer,
  /** Public trash retrieval holds the card at the reveal spot before landing. */
  trashRetrieval: 2_000,
  handPlay: CARD_MOTION.entrance,
  /** Hold the played Program at the resolving spot before showing its effect. */
  programRevealHoldMs: 1_000,
  cardExit: CARD_MOTION.transfer,
  cardEnter: CARD_MOTION.transfer,
  cardAttach: CARD_MOTION.transfer,
  cardLand: CARD_MOTION.settle,
  cardReveal: CARD_MOTION.feedback,
  legendReveal: CARD_MOTION.flip,
  effectTarget: 1240,
  effectTargetImpactDelayMs: 620,
  resourceFloat: CARD_MOTION.feedback,
  combatDeclare: CARD_MOTION.feedback,
  /** Keep both participants and the fight result visible before defeated cards exit. */
  combatResolve: 1_600,
  gigMove: CARD_MOTION.transfer,
  phaseChange: CARD_MOTION.feedback,
  entityStateChange: CARD_MOTION.tap,
  randomization: CARD_MOTION.feedback,
  actionEmphasis: CARD_MOTION.feedback,
  gameResult: CARD_MOTION.result,
  drawStaggerMs: CARD_MOTION.stagger,
  drawStaggerCapMs: CARD_MOTION.staggerCap,
} as const;

export type AnimationDurationKey = keyof typeof ANIMATION_DURATIONS_MS;
