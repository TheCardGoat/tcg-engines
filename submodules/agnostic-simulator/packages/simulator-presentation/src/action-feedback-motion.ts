import { animationSpeedScale, type AnimationSpeed } from "@tcg/simulator-runtime/animation";
import { ACTION_PRESENTATIONS, type PresentedAction } from "./action-recipes";
import { AnimationScope } from "./animation-scope";

export function hasLocalActionFeedback(action: PresentedAction) {
  return ["stat", "status", "shuffle", "relation", "counter"].includes(
    ACTION_PRESENTATIONS[action].recipe,
  );
}

/** A bounded edge treatment. The actual values and persistent markers belong to the board. */
export async function playActionFeedback(
  scope: AnimationScope,
  element: Element,
  action: PresentedAction,
  options: { speed: AnimationSpeed; reduced: boolean },
  onBeat: () => void,
) {
  const scale = animationSpeedScale(options.speed);
  if (!scope.active) return;
  if (!scale) {
    onBeat();
    return;
  }
  const recipe = ACTION_PRESENTATIONS[action].recipe;
  const descending = ["debuff", "lifeLoss", "resourceSpend", "statusRemove"].includes(action);
  const emphasis: Keyframe[] = options.reduced
    ? [{ opacity: 0 }, { opacity: 0.9 }]
    : recipe === "counter"
      ? [
          { opacity: 0, transform: "scale(1.06)" },
          { opacity: 1, transform: "scaleX(.12) scaleY(.96)" },
        ]
      : recipe === "shuffle"
        ? [
            { opacity: 0, transform: "translateX(0) scale(1)" },
            { opacity: 0.9, transform: "translateX(-5px) scale(.98)" },
            { opacity: 0.9, transform: "translateX(5px) scale(.98)" },
            { opacity: 1, transform: "translateX(0) scale(1)" },
          ]
        : [
            { opacity: 0, transform: descending ? "scale(1.08)" : "scale(.94)" },
            { opacity: 1, transform: "scale(1)" },
          ];
  await scope.animate(element, emphasis, {
    duration: (options.reduced ? 80 : recipe === "counter" ? 120 : 180) * scale,
    easing: "ease-out",
    fill: "both",
  }).finished;
  if (!scope.active) return;
  onBeat();
  await scope.animate(element, [{ opacity: 1 }, { opacity: 0 }], {
    duration: (options.reduced ? 100 : recipe === "counter" ? 120 : 300) * scale,
    easing: "ease-out",
    fill: "both",
  }).finished;
}
