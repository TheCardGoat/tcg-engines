import { useLayoutEffect, useRef } from "react";

export interface CardStageRect {
  left: number;
  top: number;
  width: number;
  height: number;
}
export interface CardStageTravel {
  from: CardStageRect;
  returning?: boolean;
  reducedMotion?: boolean;
  onReturned?: () => void;
}

/** Cosmetic geometry only: the game retains ownership of the card and its choices. */
export function useCardStageTravel(node: HTMLElement | null, travel?: CardStageTravel) {
  const done = useRef(travel?.onReturned);
  done.current = travel?.onReturned;
  const from = travel?.from;
  const returning = travel?.returning;
  const reduced = travel?.reducedMotion;
  useLayoutEffect(() => {
    if (!node || !from) return;
    const destination = node.getBoundingClientRect();
    if (reduced || !node.animate || !destination.width || !destination.height) {
      if (returning) done.current?.();
      return;
    }
    const atHand = {
      transform: `translate(${from.left - destination.left}px, ${from.top - destination.top}px) scale(${from.width / destination.width}, ${from.height / destination.height})`,
    };
    const atStage = { transform: "translate(0px, 0px) scale(1, 1)" };
    const animation = node.animate(returning ? [atStage, atHand] : [atHand, atStage], {
      duration: returning ? 220 : 300,
      easing: "cubic-bezier(.2,.8,.2,1)",
      fill: "both",
    });
    let cancelled = false;
    void animation.finished
      .then(() => {
        if (!cancelled && returning) done.current?.();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      animation.cancel();
    };
  }, [node, from, returning, reduced]);
}
