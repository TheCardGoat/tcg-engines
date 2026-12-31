import { expect, test } from "vite-plus/test";
import { analyzeCadence, analyzeTransfer, type FramePoint } from "./frame-trace";

const origin = { x: 20, y: 30 };
const destination = { x: 220, y: 30 };

function trace(xs: number[], interval = 16): FramePoint[] {
  return xs.map((x, i) => ({ at: i * interval, x, y: 30 }));
}

test("cadence uses elapsed intervals and reports a missed frame separately", () => {
  expect(analyzeCadence([200, 220, 240, 280])).toEqual({ frames: 4, fps: 38, maxGapMs: 40 });
  expect(analyzeCadence([200]).fps).toBeNull();
  expect(analyzeCadence([])).toEqual({ frames: 0, fps: null, maxGapMs: 0 });
});

test.each([196, 392, 616])(
  "tracks eased movement at %i ms, including a held source",
  (duration) => {
    const points = trace([20, 20, 20, 20], 50);
    for (let t = 0; t < duration; t += 16) {
      const u = Math.min(1, t / (duration * 0.9));
      points.push({ at: 200 + t, x: 20 + 200 * u * u * (3 - 2 * u), y: 30 });
    }
    const result = analyzeTransfer(points, origin, destination, duration)!;
    expect(result.issues).toEqual([]);
    expect(result.distancePx).toBe(200);
    expect(result.contactAtMs).toBeGreaterThan(200 + duration * 0.8);
    expect(result.contactAtMs).toBeLessThan(200 + duration);
  },
);

test("contact follows the observed arrival, not the scheduled duration or final dwell", () => {
  const points = trace([20, 45, 70, 120, 180, 218, 220, 220], 35);
  const result = analyzeTransfer(points, origin, destination, 300)!;
  expect(result.contactAtMs).toBe(175);
  expect(result.issues).toEqual([]);
});

test("travel cannot be compressed into two frames followed by a stationary wait", () => {
  const points = trace([20, 120, 220, 220, 220, 220, 220, 220], 24);
  expect(analyzeTransfer(points, origin, destination, 196)?.issues).toContain(
    "Transfer arrived too early",
  );
});

test("a stationary visible overlay, a single jump and a mid-flight stall cannot pass", () => {
  for (const [xs, reason] of [
    [[20, 20, 20, 20], /frozen/i],
    [[20, 22, 218, 220], /jumped/i],
    [[20, 80, 110, 110, 110, 110, 165, 220], /stalled/i],
  ] as const) {
    const result = analyzeTransfer(trace([...xs], 40), origin, destination, 300)!;
    expect(result.issues.join()).toMatch(reason);
    expect(result.contactAtMs).toBeNull();
  }
});

test("rejects incorrect endpoints, wrong turns, reversals and missing samples", () => {
  for (const points of [
    trace([100, 150, 190, 220]),
    trace([20, 55, 120, 165]),
    trace([20, 80, 150, 220]).map((p, i) => (i === 1 ? { ...p, y: 65 } : p)),
    trace([20, 80, 150, 80, 160, 220]),
    trace([20]),
    [],
  ]) {
    expect(analyzeTransfer(points, origin, destination, 250)?.issues.length).toBeGreaterThan(0);
  }
});

test("underlays pass through the lower waypoint and may end just before the last paint", () => {
  const points = trace([20, 70, 120, 170, 220, 220, 220, 220], 40).map((p, i) => ({
    ...p,
    y: [30, 55, 80, 105, 130, 100, 70, 42][i]!,
  }));
  const result = analyzeTransfer(points, origin, destination, 300, 100)!;
  expect(result.issues).toEqual([]);
  expect(result.distancePx).toBe(312);
  expect(result.contactAtMs).toBe(280);
  expect(analyzeTransfer(points.slice(0, -2), origin, destination, 300, 100)?.issues).toContain(
    "Transfer missed its destination",
  );
  const direct = trace([20, 100, 180, 220]);
  expect(analyzeTransfer(direct, origin, destination, 300, 100)?.issues).toContain(
    "Transfer skipped the underlay",
  );
});

test("a non-displaced transfer or instant mode does not require motion", () => {
  expect(analyzeTransfer([], origin, origin, 300)).toBeNull();
  expect(analyzeTransfer([], origin, destination, 0)).toBeNull();
});

test.each([196, 392, 616])("30 and 60 Hz preserve the underlay at %i ms", (duration) => {
  for (const rate of [30, 60]) {
    const points: FramePoint[] = [];
    for (let at = 0; at < duration; at += 1000 / rate) {
      const u = at / duration;
      points.push({
        at,
        x: 20 + 200 * Math.min(1, u / 0.7),
        y: 30 + 140 * (u < 0.7 ? u / 0.7 : (1 - u) / 0.3),
      });
    }
    const result = analyzeTransfer(points, origin, destination, duration, 140)!;
    expect(result.issues).toEqual([]);
    expect(result.contactAtMs).toBe(points.at(-1)?.at);
  }
});
