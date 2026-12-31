interface Center {
  readonly x: number;
  readonly y: number;
}

export interface FramePoint extends Center {
  /** Milliseconds on the observer's clock, including any wait before this step. */
  readonly at: number;
}

export interface FrameCadence {
  frames: number;
  fps: number | null;
  maxGapMs: number;
}

export interface TransferTrace {
  distancePx: number;
  contactAtMs: number | null;
  issues: string[];
}

/** Frame callbacks measure browser cadence, not how many frames reached the display. */
export function analyzeCadence(times: readonly number[]): FrameCadence {
  let maxGapMs = 0;
  for (let i = 1; i < times.length; i++) {
    maxGapMs = Math.max(maxGapMs, times[i]! - times[i - 1]!);
  }
  const span = times.length > 1 ? times[times.length - 1]! - times[0]! : 0;
  return {
    frames: times.length,
    fps: span > 0 ? Math.round(((times.length - 1) * 1000) / span) : null,
    maxGapMs: Math.round(maxGapMs),
  };
}

function distance(a: Center, b: Center) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function distanceToSegment(p: Center, from: Center, to: Center) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const fraction = ((p.x - from.x) * dx + (p.y - from.y) * dy) / (dx * dx + dy * dy);
  const t = Math.max(0, Math.min(1, fraction));
  return distance(p, { x: from.x + t * dx, y: from.y + t * dy });
}

/** Inspect the visible transfer copy only. Never count the settled card as travel. */
export function analyzeTransfer(
  points: readonly FramePoint[],
  origin: Center,
  destination: Center,
  durationMs: number,
  underlayHeightPx = 0,
): TransferTrace | null {
  const span = distance(origin, destination);
  if (durationMs <= 0 || span < 4) return null;
  if (points.length < 2)
    return { distancePx: 0, contactAtMs: null, issues: ["Too few frames to verify travel"] };

  // EntityTransferLayer eases along a straight line. An underlay instead
  // travels below its host, then slides up one card height during the last 30%.
  const waypoint = { x: destination.x, y: destination.y + underlayHeightPx };
  const firstLeg = distance(origin, waypoint);
  const route = firstLeg + underlayHeightPx;
  const tolerance = Math.max(6, span * 0.1);
  let travel = 0;
  let largestStep = 0;
  let stoppedAt = points[0]!;
  let departure = points[0]!;
  let stalled = false;
  let offPath = false;
  for (const [index, point] of points.entries()) {
    if (index > 0) {
      const step = distance(point, points[index - 1]!);
      travel += step;
      largestStep = Math.max(largestStep, step);
    }
    if (distance(point, origin) < tolerance) departure = point;
    if (
      distanceToSegment(point, origin, waypoint) > tolerance &&
      (!underlayHeightPx || distanceToSegment(point, waypoint, destination) > tolerance)
    )
      offPath = true;
    // Deliberate holds before departure and after landing are valid.
    if (
      distance(point, origin) < tolerance ||
      distance(point, destination) < tolerance ||
      distance(point, stoppedAt) > 1
    )
      stoppedAt = point;
    else if (point.at - stoppedAt.at >= Math.max(70, durationMs * 0.2)) stalled = true;
  }
  const distancePx = Math.round(travel);
  if (points.every((point) => distance(point, points[0]!) < Math.max(2, span * 0.04)))
    return { distancePx, contactAtMs: null, issues: ["Frozen transfer"] };

  const issues: string[] = [];
  if (largestStep > route * 0.55) issues.push("Transfer jumped in one frame");
  // The eased path takes over half its duration to cover the middle 80%.
  // Catch a compressed flight even when the overlay waits out the timer.
  else if (
    points.some(
      (p) => distance(p, destination) < tolerance && p.at - departure.at < durationMs * 0.3,
    )
  )
    issues.push("Transfer arrived too early");
  if (stalled) issues.push("Transfer stalled mid-flight");
  if (distance(points[0]!, origin) > Math.max(8, firstLeg * 0.25))
    issues.push("Transfer missed its origin");
  if (offPath || travel > route * 1.25) issues.push("Transfer left its path");
  if (underlayHeightPx && !points.some((p) => distance(p, waypoint) < underlayHeightPx * 0.3))
    issues.push("Transfer skipped the underlay");

  // The driver removes the overlay at the deadline. The final linear insertion
  // can end one observed frame short. Bound that allowance to one 30 Hz frame.
  const last = points[points.length - 1]!;
  const interval = (last.at - points[0]!.at) / (points.length - 1);
  const frameAllowance = Math.min(34, Math.max(22, interval * 1.1));
  const slack = underlayHeightPx
    ? underlayHeightPx * Math.min(0.6, frameAllowance / (0.3 * durationMs))
    : Math.max(4, span * 0.06);
  if (distance(last, destination) > slack) issues.push("Transfer missed its destination");
  const contact = points.find((p) => distance(p, destination) <= 2);
  return {
    distancePx,
    contactAtMs: issues.length ? null : (contact ?? last).at,
    issues,
  };
}
