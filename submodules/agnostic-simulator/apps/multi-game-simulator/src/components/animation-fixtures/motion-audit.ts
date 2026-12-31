import type { AnimationRef, AnimationStepV2 } from "@tcg/protocol/animations";
import { compareCues, observeCueStarts, type CueTarget, type CueTiming } from "./cue-audit";
import { analyzeCadence, analyzeTransfer, type FramePoint, type FrameCadence } from "./frame-trace";
import type { CompiledAnimationPlan } from "@tcg/simulator-runtime/animation";
import type { SimulatorTransitionSettledEvent, AnimationNodeRegistry } from "@tcg/simulator-ui";

export interface MotionResult {
  status: "passed" | "failed" | "instant" | "diagnostic";
  detail: string;
  elapsed: number;
  cadence: FrameCadence;
  distances: number[];
  sync: CueTiming[];
}

// Expectations are independent of the renderer. A missing render must not pass just
// because the store advanced. The viewer of this board always occupies "fixture".
export function expectedSounds(plan: CompiledAnimationPlan) {
  return plan.steps.flatMap(({ step, audioStartAtMs, startAtMs }) => {
    const cue =
      step.type === "gameResult" && step.outcome === "winner"
        ? step.winner?.id === "fixture"
          ? "game.win"
          : "game.loss"
        : step.audioCue;
    return cue ? [{ cue, at: audioStartAtMs ?? startAtMs, step, startAtMs }] : [];
  });
}

function selectors(step: AnimationStepV2): string[] {
  switch (step.type) {
    case "entityTransfer":
      return ['[data-animation-transfer-entity="' + step.entity.id + '"]'];
    case "entityStateChange":
      return ['[data-animation-state-change="' + step.change + '"]'];
    case "emphasize":
      return ['[data-animation-emphasis-style="' + step.style + '"]'];
    case "effect":
      if (step.scene)
        return [
          "[data-cinematic-scene]",
          ...step.scene.tracks.map((track) => '[data-scene-track="' + track.id + '"]'),
        ];
      if (step.cinematic) return ['[data-cinematic-style="' + step.cinematic + '"]'];
      if (step.presentation === "source-card")
        return ['[data-animation-overlay="source-card-effect"]', "[data-animation-effect-arrow]"];
      return ["[data-animation-effect-arrow]"];
    case "combat":
      return ['[data-combat-reason="' + step.reason + '"]'];
    case "valueDelta":
      return ['[data-animation-overlay="value-delta"]'];
    case "phaseChange":
      return ['[data-animation-variant="' + step.variant + '"]'];
    case "randomization":
      return ['[data-animation-randomization-kind="' + step.kind + '"]'];
    case "comparison":
      return ['[data-animation-overlay="comparison"]'];
    case "gameResult":
      return [
        '[data-animation-game-result="' +
          (step.outcome === "draw"
            ? "draw"
            : step.winner?.id === "fixture"
              ? "victory"
              : "defeat") +
          '"]',
      ];
    case "hold":
      return [];
  }
}

const layer =
  "[data-animation-transfer-layer],[data-animation-overlay-layer],[data-animation-state-change-layer],[data-animation-overlay]";
const live =
  "[data-animation-transfer-entity],[data-animation-state-change],[data-animation-overlay],[data-animation-effect-arrow],[data-cinematic-style],[data-cinematic-scene]";

function center(rect: DOMRect) {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

// Read the registered endpoints before presentation moves the source. Never
// derive the expected route from the moving copy we are trying to validate.
function transferPaths(plan: CompiledAnimationPlan, registry: AnimationNodeRegistry) {
  const paths = new Map<
    string,
    {
      from?: DOMRect;
      to?: DOMRect;
      points: FramePoint[];
      duration: number;
      underlay: boolean;
    }
  >();
  for (const { step, durationMs } of plan.steps) {
    if (step.type !== "entityTransfer") continue;
    paths.set(selectors(step)[0]!, {
      from: step.from && registry.getPreferred(step.from)?.node.getBoundingClientRect(),
      to: step.to && registry.getPreferred(step.to)?.node.getBoundingClientRect(),
      points: [],
      duration: durationMs,
      underlay: step.destinationPresentation === "underlay",
    });
  }
  return paths;
}

// The driver portals into body. Inspect only its top-level presentation layers
// on this isolated page. All readings use the same monotonic clock as audio.
export function observeMotion(
  board: HTMLElement,
  plan: CompiledAnimationPlan,
  registry: AnimationNodeRegistry,
) {
  const started = performance.now();
  const wanted = new Set(plan.steps.flatMap(({ step }) => selectors(step)));
  const seen = new Map<string, number>();
  const frames: number[] = [];
  const paths = transferPaths(plan, registry);
  // A weighted landing has a second, visible impact after the transfer. Read
  // the actual slot compression independently of the authored sound offset.
  const landings = plan.steps.flatMap<{
    step: AnimationStepV2;
    ref: AnimationRef;
    height: number;
    minHeight: number;
    impact: number | null;
  }>(({ step }) =>
    step.type === "effect"
      ? (step.scene?.tracks.flatMap((track) => {
          if (track.kind !== "reaction" || track.motion !== "landing") return [];
          const height = registry.getPreferred(track.at)?.node.getBoundingClientRect().height ?? 0;
          return [{ step, ref: track.at, height, minHeight: height, impact: null }];
        }) ?? [])
      : [],
  );
  const transforms = new Map<string, Set<string>>();
  for (const { step } of plan.steps) {
    if (step.type === "entityStateChange") transforms.set(selectors(step)[0]!, new Set());
  }
  const audio = observeCueStarts(started);
  const settled: SimulatorTransitionSettledEvent[] = [];
  const layers = () =>
    Array.from(board.ownerDocument.body.children).filter((el) => el.matches(layer));
  let closed = false;
  let rendered = false;
  let visibleEnd = 0;
  let frame = 0;
  function sample() {
    const at = performance.now() - started;
    const roots = layers();
    const active = roots.some((root) => root.matches(live) || root.querySelector(live));
    if (active) {
      rendered = true;
      for (const landing of landings) {
        const node = registry.getPreferred(landing.ref)?.node;
        const height = node?.getBoundingClientRect().height;
        if (height && height < landing.minHeight) {
          landing.minHeight = height;
          landing.impact = at;
        }
      }
    }
    // Include callbacks between visible steps, so an intentional hold in a
    // sequence does not look like a dropped frame. Exclude trailing cleanup.
    if (rendered) frames.push(at);
    if (active) visibleEnd = frames.length;
    for (const selector of wanted) {
      const path = paths.get(selector);
      const stateChange = transforms.get(selector);
      if (!path && !stateChange && seen.has(selector)) continue;
      for (const root of roots) {
        const el = root.matches(selector) ? root : root.querySelector(selector);
        if (!el) continue;
        // A scene marker registers a track. It is not painted geometry.
        if (el.hasAttribute("data-scene-track")) {
          seen.set(selector, at);
          break;
        }
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        if (
          !rect.width ||
          !rect.height ||
          Number(style.opacity) <= 0 ||
          style.visibility === "hidden"
        )
          continue;
        if (!seen.has(selector)) seen.set(selector, at);
        path?.points.push({ at, ...center(rect) });
        stateChange?.add(style.transform);
        break;
      }
    }
    frame = requestAnimationFrame(sample);
  }
  frame = requestAnimationFrame(sample);
  function close() {
    closed = true;
    cancelAnimationFrame(frame);
    audio.close();
  }
  function result({
    muted,
    missing,
    issues,
  }: {
    muted: boolean;
    missing: boolean;
    issues: string[];
  }): MotionResult {
    close();
    const elapsed = Math.round(performance.now() - started);
    const instant = plan.primaryDurationMs === 0;
    if (
      settled.length !== 1 ||
      settled[0]?.outcome !== "completed" ||
      settled[0].correlationId !== plan.id
    )
      issues.push("Missing or repeated completion");
    if (layers().some((root) => root.matches(live) || root.querySelector(live)))
      issues.push("Overlay still present");
    if ((instant || !wanted.size) && rendered) issues.push("Unexpected motion");
    if (!instant && !missing) {
      for (const selector of wanted)
        if (!seen.has(selector)) issues.push("No frame for " + selector);
      if (elapsed + 34 < plan.primaryDurationMs) issues.push("Finished early");
    }
    const distances: number[] = [];
    const arrivals = new Map<string, number>();
    if (!instant && !missing) {
      for (const [selector, path] of paths) {
        if (!path.from || !path.to) {
          issues.push("Missing transfer endpoint");
          continue;
        }
        const trace = analyzeTransfer(
          path.points,
          center(path.from),
          center(path.to),
          path.duration,
          path.underlay ? path.to.height : 0,
        );
        if (!trace) continue;
        distances.push(trace.distancePx);
        issues.push(...trace.issues);
        if (trace.contactAtMs !== null) arrivals.set(selector, trace.contactAtMs);
      }
      for (const landing of landings) {
        if (landing.impact === null || landing.minHeight > landing.height * 0.96)
          issues.push("Missing landing compression");
      }
      for (const values of transforms.values()) {
        if (values.size === 1) issues.push("Frozen card state change");
      }
    }
    const targets = muted
      ? []
      : expectedSounds(plan)
          .sort((a, b) => a.at - b.at)
          .map(({ cue, step, at, startAtMs }): CueTarget => {
            const impact = landings.find((landing) => landing.step === step);
            if (impact)
              return { cue, reference: "impact", at: instant || missing ? null : impact.impact };
            const selector = selectors(step)[0]!;
            const first = seen.get(selector);
            const arrival =
              step.type === "entityTransfer" &&
              cue === "card.play" &&
              step.audioOffsetMs === undefined;
            const offset = at - startAtMs;
            return {
              cue,
              reference: arrival ? "arrival" : offset ? "frame + offset" : "first frame",
              at:
                instant || missing || first === undefined
                  ? null
                  : arrival
                    ? (arrivals.get(selector) ?? null)
                    : first + offset,
            };
          });
    const sync = compareCues(targets, audio.starts, issues);
    const status = issues.length
      ? "failed"
      : missing
        ? "diagnostic"
        : instant
          ? "instant"
          : "passed";
    const visuals = instant
      ? "Instant state"
      : missing
        ? "Missing targets"
        : wanted.size
          ? seen.size + "/" + wanted.size + " visual checks"
          : "Timed pause";
    const sound = muted
      ? "Muted"
      : audio.starts.length
        ? audio.starts.length + " sound start" + (audio.starts.length > 1 ? "s" : "")
        : "Silent";
    return {
      status,
      elapsed,
      sync,
      distances,
      cadence: analyzeCadence(frames.slice(0, visibleEnd)),
      detail: issues.join(" · ") || visuals + " · " + sound + " · Settled and cleared",
    };
  }
  // Announcements deliberately outlive the command lock. A sound scheduled
  // on the instant clock can also start after the first two browser frames.
  async function waitForFeedback(muted: boolean) {
    const count = muted ? 0 : expectedSounds(plan).length;
    const announcement = plan.primaryDurationMs > plan.interactionBlockingDurationMs;
    const deadline = performance.now() + (announcement ? plan.primaryDurationMs : 0) + 500;
    while (
      !closed &&
      performance.now() < deadline &&
      (audio.starts.length < count ||
        (announcement &&
          layers().some((root) =>
            root.querySelector('[data-animation-interaction="nonblocking"]'),
          )))
    ) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
  }
  return { settled, close, result, waitForFeedback };
}
