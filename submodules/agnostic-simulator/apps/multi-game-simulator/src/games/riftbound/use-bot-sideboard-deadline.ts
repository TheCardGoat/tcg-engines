import { useEffect, useRef, useState } from "react";
import type { MatchState } from "@tcg/riftbound-engine";
export const BOT_SIDEBOARD_DURATION_MS = 60_000;
/** The deadline belongs to the preparation phase, never to the editable UI draft. */
export function useBotSideboardDeadline(
  series: MatchState | undefined,
  preparing: boolean,
  onExpire: (base: MatchState) => void,
) {
  const active = preparing && series?.phase === "sideboarding";
  const round = series?.results.length;
  const latest = useRef({ series, onExpire });
  latest.current = { series, onExpire };
  const [deadline, setDeadline] = useState<number>();
  useEffect(() => {
    if (!active || !latest.current.series) {
      setDeadline(undefined);
      return;
    }
    const base = structuredClone(latest.current.series);
    const expires = Date.now() + BOT_SIDEBOARD_DURATION_MS;
    setDeadline(expires);
    let completed = false;
    const check = () => {
      if (completed || Date.now() < expires) return;
      completed = true;
      latest.current.onExpire(base);
    };
    const timeout = window.setTimeout(check, BOT_SIDEBOARD_DURATION_MS);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      completed = true;
      window.clearTimeout(timeout);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [active, round]);
  return active ? deadline : undefined;
}
