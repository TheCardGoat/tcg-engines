import type { EngineAnimation } from "@tcg/op-engine";
import {
  CARD_MOTION,
  consecutiveAnimationStaggerMs,
  type SimulatorAudioCueId,
} from "@tcg/protocol/animations";

/** Practice and server projections use different anchors, but share one clock and palette. */
export function onePieceStepPresentation(
  animation: EngineAnimation,
  index: number,
  animations: readonly EngineAnimation[],
) {
  const { data } = animation;
  const startAtMs = Math.min(
    CARD_MOTION.staggerCap,
    consecutiveAnimationStaggerMs(animations, index, ({ data }) =>
      data.kind === "cardMove"
        ? `${data.fromOwner}:${data.fromZone}>${data.toOwner}:${data.toZone}`
        : null,
    ),
  );
  return {
    startAtMs,
    durationMs: data.kind === "cardMove" ? CARD_MOTION.transfer : CARD_MOTION.feedback,
    audioCue: onePieceAudioCue(data),
  };
}

function onePieceAudioCue(data: EngineAnimation["data"]): SimulatorAudioCueId | undefined {
  switch (data.kind) {
    case "cardMove":
      if (data.fromZone === "deck" && data.toZone === "hand") return "card.draw";
      if (data.toZone === "trash") return "card.discard";
      if (data.fromZone === "hand") return "card.play";
      return "card.move";
    case "attack":
      return "combat.start";
    case "effect":
      return "effect.trigger";
    case "generic":
      return data.name === "donAttached" ? "resource.gain" : undefined;
  }
}
