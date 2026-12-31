/** The local player's away state, as sent through `activity_update`. */
export interface PlayerActivitySnapshot {
  idle: boolean;
  tabVisible: boolean;
}

const ACTIVITY_EVENTS = ["mousemove", "mousedown", "keydown", "touchstart", "wheel"] as const;
const INPUT_THROTTLE_MS = 500;

/**
 * Reports when the local player is away: no input for `idleMs`, or a hidden
 * tab. `onChange` runs once on attach and again whenever the state changes.
 * Returns the detach function.
 */
export function trackPlayerActivity(options: {
  idleMs: number;
  onChange: (snapshot: PlayerActivitySnapshot) => void;
}): () => void {
  if (typeof document === "undefined") return () => {};

  let idle = false;
  let lastHandledAt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const report = () => options.onChange({ idle, tabVisible: !document.hidden });

  const armIdleTimer = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      idle = true;
      report();
    }, options.idleMs);
  };

  const onInput = () => {
    const now = Date.now();
    // Mouse move fires many times a second, so the timer only restarts at a
    // bounded rate. Any later input still counts from the last restart.
    if (now - lastHandledAt < INPUT_THROTTLE_MS) return;
    lastHandledAt = now;
    armIdleTimer();
    if (idle) {
      idle = false;
      report();
    }
  };

  const onVisibilityChange = () => {
    // Coming back to the tab is activity: the player is looking at the board.
    idle = false;
    if (!document.hidden) armIdleTimer();
    report();
  };

  document.addEventListener("visibilitychange", onVisibilityChange);
  for (const event of ACTIVITY_EVENTS) {
    window.addEventListener(event, onInput, { passive: true });
  }
  armIdleTimer();
  report();

  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    for (const event of ACTIVITY_EVENTS) window.removeEventListener(event, onInput);
  };
}
