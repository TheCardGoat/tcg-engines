import { useEffect, useState } from "react";
/** Optional local-practice diagnostics. Samples frame scheduling, not a universal GPU guarantee. */
export function usePracticePerformance(enabled: boolean) {
  const [stats, setStats] = useState<{
    samples: number;
    fps: number;
    p95ms: number;
    over32ms: number;
  } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const frames: number[] = [];
    let handle = 0,
      last = 0;
    const start = performance.now();
    const frame = (now: number) => {
      if (last && now - start > 2000 && !document.hidden) {
        frames.push(now - last);
        if (frames.length > 600) frames.shift();
      }
      last = now;
      handle = requestAnimationFrame(frame);
    };
    handle = requestAnimationFrame(frame);
    const timer = setInterval(() => {
      if (!frames.length) return;
      const sorted = [...frames].sort((a, b) => a - b),
        avg = frames.reduce((a, b) => a + b, 0) / frames.length;
      setStats({
        samples: frames.length,
        fps: Math.round(10000 / avg) / 10,
        p95ms: Math.round(sorted[Math.floor(sorted.length * 0.95)]! * 10) / 10,
        over32ms: frames.filter((n) => n > 32).length,
      });
    }, 1000);
    return () => {
      cancelAnimationFrame(handle);
      clearInterval(timer);
    };
  }, [enabled]);
  return stats;
}
