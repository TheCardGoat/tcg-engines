import { expect, test } from "vitest";
import { cardMotionMs } from "@tcg/simulator-runtime/animation";
import { resolveLateMountClock, resolveCardTransferPose } from "./motion";

test.each(["off", "fast", "normal", "slow"] as const)(
  "late card clones keep the %s deadline",
  (speed) => {
    const durationMs = cardMotionMs("transfer", speed);
    for (const late of [0, 15, durationMs * 0.8, durationMs + 10]) {
      const clock = resolveLateMountClock({
        elapsedAtMountMs: 100 + late,
        startAtMs: 100,
        durationMs,
      });
      expect(clock.offsetMs + clock.durationMs).toBe(durationMs);
      expect(clock.offsetMs).toBeLessThanOrEqual(late);
      expect(clock.durationMs).toBeLessThanOrEqual(durationMs);
    }
  },
);

test("a plain card reaches its resting center at contact", () => {
  const pose = resolveCardTransferPose({
    elapsedMs: 353,
    durationMs: 392,
    startAtMs: 0,
    source: { left: 0, top: 0, width: 100, height: 140 },
    destination: { left: 500, top: 300, width: 100, height: 140 },
    faceChanges: false,
    sourceVisible: true,
    destinationVisible: true,
  });
  expect(pose.centerX).toBeCloseTo(550);
  expect(pose.centerY).toBeCloseTo(370);
});
