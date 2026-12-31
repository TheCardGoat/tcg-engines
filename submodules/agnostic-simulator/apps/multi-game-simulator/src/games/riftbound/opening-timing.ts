import { useEffect, useRef } from "react";

/** Opening beats consume visible time only. The key also separates zero-duration beats. */
export function useOpeningDelay(duration: number | undefined, key: string, onComplete: () => void) {
  const latest = useRef(onComplete);
  latest.current = onComplete;
  useEffect(() => {
    if (duration === undefined) return;
    let remaining = duration;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let started = 0;
    const visibility = () => {
      if (timer !== undefined) {
        clearTimeout(timer);
        remaining = Math.max(0, remaining - (performance.now() - started));
        timer = undefined;
      }
      if (!document.hidden) {
        started = performance.now();
        timer = setTimeout(() => latest.current(), remaining);
      }
    };
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [duration, key]);
}
