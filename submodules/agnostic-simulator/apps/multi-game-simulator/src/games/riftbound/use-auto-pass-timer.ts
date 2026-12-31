import { useEffect, useRef, useState } from "react";

/** Idle seconds before an open priority window auto-passes on the player's behalf. */
export const PASS_TIMER_SECONDS = 15;
/** One press of the timer sigil adds this many seconds, once per window. */
export const PASS_TIMER_EXTENSION_SECONDS = 30;

export type RiftboundPassTimerControl = {
  /** Seconds left until the auto-pass, rounded up for display. */
  seconds: number;
  /** Elapsed share of the current budget, 0..1 — drives the Pass fill. */
  progress: number;
  /** True after the one allowed extension was spent. */
  extended: boolean;
  extend: () => void;
};

export type RiftboundPassTimer = RiftboundPassTimerControl & { active: boolean };

/**
 * Counts down while `armed` holds. `resetKey` is the game state identity, so
 * any committed action from either side re-arms a fresh window. Expiry fires
 * `onExpire` exactly once — in practice that commits the pass action.
 */
export function usePassTimer(
  armed: boolean,
  resetKey: unknown,
  onExpire: () => void,
): RiftboundPassTimer {
  const expire = useRef(onExpire);
  expire.current = onExpire;
  const deadline = useRef(0);
  const budget = useRef(PASS_TIMER_SECONDS * 1000);
  const fired = useRef(false);
  const [remaining, setRemaining] = useState<number>();
  const [extended, setExtended] = useState(false);

  useEffect(() => {
    if (!armed) {
      fired.current = false;
      setExtended(false);
      setRemaining(undefined);
      return;
    }
    deadline.current = performance.now() + PASS_TIMER_SECONDS * 1000;
    budget.current = PASS_TIMER_SECONDS * 1000;
    fired.current = false;
    setExtended(false);
    setRemaining(PASS_TIMER_SECONDS * 1000);
    const tick = () => {
      const left = Math.max(0, deadline.current - performance.now());
      // Only re-render when the displayed second changes.
      setRemaining((previous) =>
        previous !== undefined && Math.ceil(left / 1000) === Math.ceil(previous / 1000)
          ? previous
          : left,
      );
      if (left <= 0 && !fired.current) {
        fired.current = true;
        expire.current();
      }
    };
    const handle = window.setInterval(tick, 250);
    return () => window.clearInterval(handle);
  }, [armed, resetKey]);

  const left = remaining;
  const active = armed && left !== undefined;
  return {
    active,
    seconds: active ? Math.ceil(left / 1000) : 0,
    progress: active ? Math.min(1, 1 - left / budget.current) : 0,
    extended,
    extend: () => {
      if (!armed || fired.current || extended) return;
      deadline.current += PASS_TIMER_EXTENSION_SECONDS * 1000;
      budget.current += PASS_TIMER_EXTENSION_SECONDS * 1000;
      fired.current = false;
      setExtended(true);
      setRemaining(deadline.current - performance.now());
    },
  };
}
