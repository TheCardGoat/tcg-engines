import { Fragment, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import { IconPlayerPlayFilled, IconPlayerStopFilled } from "@tabler/icons-react";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import {
  CARD_MOTION,
  compileAnimationPlan,
  type AnimationSpeed,
} from "@tcg/simulator-runtime/animation";
import {
  AnimatedEntitySlot,
  AnimatedZoneSlot,
  createSimulatorAnimationScope,
  type SimulatorTransitionSettledEvent,
} from "@tcg/simulator-ui";
import {
  initSimulatorSoundService,
  playSimulatorSound,
} from "@tcg/simulator-presentation/audio/sound-service";
import { useSimulatorCueScheduler } from "../../simulator/audio/useSimulatorCueScheduler";
import { isCyberpunkPresentationPending } from "../../games/cyberpunk/animation/input-readiness";
import { observeCueStarts } from "./cue-audit";
import { FixtureCard } from "./CinematicBench";
import classes from "./CinematicBench.module.css";
import styles from "./MatchStressBench.module.css";

export const MATCH_STRESS_CASES = [
  {
    id: "burst",
    title: "Ordered burst",
    description:
      "Receive four updates at once. Play each transfer in order before releasing input.",
  },
  {
    id: "backlog",
    title: "Live catch-up",
    description:
      "Send 28 updates with the shared live policy enabled. A backlog over six seconds should snap to the latest board.",
  },
  {
    id: "sync",
    title: "Reconnect",
    description:
      "Apply a new snapshot before the first landing. Reject an older packet and check for late sounds.",
  },
] as const;

type Scenario = (typeof MATCH_STRESS_CASES)[number];
type Settings = { speed: AnimationSpeed; reduced: boolean; muted: boolean };
const zones = ["hand", "field", "trash"] as const;
type Zone = (typeof zones)[number];
const Scope = createSimulatorAnimationScope<Zone>();
const unit: SimulatorEntity = {
  id: "stress-unit",
  title: "Unit",
  subtitle: "",
  kind: "unit",
  ownerId: "p1",
  face: "public",
  states: ["ready"],
  traits: [],
  stats: [{ label: "Power", value: "4" }],
  imageAspectRatio: 0.714,
};
const projection = {
  getEntity: (_zone: Zone, id: string, face: "public" | "hidden") =>
    id === unit.id && face === "public" ? unit : null,
  getZone: () => null,
};
const initial = { state: "hand", version: 0 } as const;
const reconnect = { state: "trash", version: 5 } as const;

interface Observation {
  started: number;
  settled: SimulatorTransitionSettledEvent[];
  lastSettled: number;
  released?: number;
  currentAt?: number;
  presented: Map<number, Zone>;
  depth: number;
  earlyInput: boolean;
  staleAccepted?: boolean;
  unsubscribe?: () => void;
  cancelObservation?: () => void;
}

interface Result {
  issues: string[];
  peak: number;
  completed: number;
  skipped: number;
  starts: number;
  currentMs: number | null;
  blockedMs: number;
  releaseMs: number | null;
}

export function MatchStressBench({ speed, reduced, muted }: Settings) {
  const [scenario, select] = useState<Scenario>(MATCH_STRESS_CASES[0]);
  const effective = reduced ? "off" : speed;
  return (
    <Runner
      key={effective + ":" + muted}
      speed={effective}
      muted={muted}
      scenario={scenario}
      select={select}
    />
  );
}

type Playback = Pick<Settings, "speed" | "muted">;
type Probe = { current: Observation | null };

function Runner({
  speed,
  muted,
  scenario,
  select,
}: Playback & { scenario: Scenario; select: (next: Scenario) => void }) {
  const [session, reset] = useState(0);
  const probe = useRef<Observation | null>(null);
  const { scheduleAnimationSteps, cancelScheduledCues } = useSimulatorCueScheduler(
    playSimulatorSound,
    !muted,
  );
  return (
    <Scope.Root
      key={session}
      sessionKey="match-stress"
      initialState={initial.state}
      initialVersion={initial.version}
      projection={projection}
      entityRenderer={FixtureCard}
      viewerSeatId={unit.ownerId}
      animationSpeed={speed}
      layoutDurationMs={CARD_MOTION.settle}
      liveCatchUp={scenario.id === "backlog"}
      onScheduleAudio={scheduleAnimationSteps}
      onCancelAudio={cancelScheduledCues}
      onTransitionSettled={(event) => {
        if (!probe.current) return;
        probe.current.settled.push(event);
        probe.current.lastSettled = performance.now();
      }}
    >
      <Controls
        speed={speed}
        muted={muted}
        scenario={scenario}
        probe={probe}
        choose={(next) => {
          cancelScheduledCues();
          select(next);
          reset((previous) => previous + 1);
        }}
      />
    </Scope.Root>
  );
}

function Controls({
  speed,
  muted,
  scenario,
  probe,
  choose,
}: Playback & {
  scenario: Scenario;
  probe: Probe;
  choose: (next: Scenario) => void;
}) {
  const actions = Scope.useActions();
  const state = Scope.useState();
  const status = Scope.useStatus();
  const gate = Scope.useCommandGate();
  const stage = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState("Ready");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>();
  const [failure, setFailure] = useState<string>();
  const instant = speed === "off";
  const Presence = instant ? Fragment : AnimatePresence;

  useLayoutEffect(
    () => () => {
      const run = probe.current;
      if (!run) return;
      probe.current = null;
      run.unsubscribe?.();
      run.cancelObservation?.();
      // Also resolve pending whenIdle waiters and cancel the audio clock.
      actions.reset();
    },
    [actions, probe],
  );

  // Sample the rendered gate, not the timestamp of the enqueue call. The
  // reconnect interrupts a running transfer with a landing sound still pending.
  useLayoutEffect(() => {
    const run = probe.current;
    if (!run || !run.started) return;
    // Cyberpunk accepts input once the board is current. The shared gate
    // remains locked until the last visual and its layout reflow finish.
    if (
      state.authoritativeVersion &&
      !isCyberpunkPresentationPending(state.presentationVersion, state.authoritativeVersion)
    )
      run.currentAt ??= performance.now();
    if (status.phase === "running" && state.presentationVersion && state.presentationState)
      run.presented.set(state.presentationVersion, state.presentationState);
    run.depth = Math.max(run.depth, status.queuedCount);
    if (status.isAnimating && gate.canDispatch()) run.earlyInput = true;
    if (gate.canDispatch() && run.settled.length > 0) run.released ??= performance.now();
    if (scenario.id !== "sync" || status.phase !== "running" || state.presentationVersion !== 1)
      return;
    const timer = window.setTimeout(() => {
      actions.replaceFromSync(reconnect);
      run.staleAccepted = actions.enqueue({ state: "field", version: 4, plan: null });
    }, 60);
    return () => clearTimeout(timer);
  }, [gate, status, scenario, state, actions, probe]);

  async function play() {
    setBusy(true);
    setResult(undefined);
    setFailure(undefined);
    setProgress("Preparing Cyberpunk events");
    actions.replaceFromSync(initial);
    const run: Observation = {
      started: 0,
      depth: 0,
      presented: new Map(),
      lastSettled: 0,
      settled: [],
      earlyInput: false,
    };
    probe.current = run;
    try {
      const [{ cyberpunkTransferBurst }] = await Promise.all([
        import("../../games/cyberpunk/animation/stress-fixture"),
        muted ? undefined : initSimulatorSoundService(),
      ]);
      if (probe.current !== run) return;
      const sync = scenario.id === "sync";
      const catchUp = scenario.id === "backlog" && !instant;
      const inputs = cyberpunkTransferBurst(catchUp ? 28 : 4);
      const expected = sync ? reconnect : inputs[inputs.length - 1]!;
      const skipped = sync || catchUp;
      const compiled = inputs.map(({ plan }) =>
        compileAnimationPlan(plan, speed, false, CARD_MOTION.settle),
      );
      const cues =
        muted || skipped ? [] : compiled.flatMap((plan) => plan.audioCues.map((c) => c.cue));
      const issues: string[] = [];
      const audio = observeCueStarts(performance.now());
      run.unsubscribe = audio.close;
      setProgress("Processing " + inputs.length + " updates");
      run.started = performance.now();
      for (const input of inputs) {
        if (!actions.enqueue(input)) issues.push("Rejected update " + input.version);
      }
      if (sync && instant) {
        actions.replaceFromSync(reconnect);
        run.staleAccepted = actions.enqueue({ state: "field", version: 4, plan: null });
      }
      const idle = await actions.whenIdle(8000);
      if (probe.current !== run) return;
      if (idle === "timeout") {
        actions.replaceFromSync(expected);
        issues.push("Playback timed out");
      }
      // Continue observing beyond the cancelled landing. A clean snapshot alone
      // does not prove that the old clock and its audio timers were discarded.
      setProgress("Checking final board and sounds");
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(
          resolve,
          (skipped ? compiled[0]!.primaryDurationMs : 0) + 250,
        );
        run.cancelObservation = () => {
          window.clearTimeout(timer);
          resolve();
        };
      });
      if (probe.current !== run) return;
      const board = stage.current;
      const cards = board?.querySelectorAll<HTMLElement>("[data-sim-entity-id]");
      if (
        cards?.length !== 1 ||
        cards[0]?.dataset.simEntityId !== unit.id ||
        cards[0]?.closest("[data-zone]")?.getAttribute("data-zone") !== expected.state ||
        board?.dataset.version !== String(expected.version) ||
        board.dataset.settled !== String(expected.version) ||
        board.dataset.authority !== String(expected.version) ||
        !cards[0].getBoundingClientRect().width ||
        getComputedStyle(cards[0]).visibility === "hidden"
      )
        issues.push("Unexpected final board");
      if (
        run.settled.length !== inputs.length ||
        inputs.some(({ correlationId }, index) => {
          const event = run.settled[index];
          return (
            event?.correlationId !== correlationId ||
            event.outcome !== (skipped ? "skipped" : "completed")
          );
        })
      )
        issues.push("Wrong settlement order or count");
      if (
        !instant &&
        !skipped &&
        inputs.some((input) => run.presented.get(input.version) !== input.state)
      )
        issues.push("Missing intermediate board");
      if (run.currentAt === undefined) issues.push("Presentation never caught up");
      if (sync && run.staleAccepted !== false) issues.push("Stale packet was not rejected");
      if (!instant && run.depth !== inputs.length - 1) issues.push("Queue did not fill");
      if (run.released === undefined || board?.dataset.input !== "ready")
        issues.push("Input stayed locked");
      else if (run.earlyInput || run.released < run.lastSettled)
        issues.push("Input released too early");
      else if (run.released - run.lastSettled > 50) issues.push("Input released over 50 ms late");
      const starts = audio.starts.map((start) => start.cue);
      if (audio.starts.some((start) => start.clock === "silent")) issues.push("Silent recording");
      // Instant cues share one timestamp. Their callback order is arbitrary.
      if (instant) {
        starts.sort();
        cues.sort();
      }
      if (starts.length !== cues.length || cues.some((cue, index) => starts[index] !== cue))
        issues.push(
          "Expected " +
            (cues.join(", ") || "silence") +
            ". Observed " +
            (starts.join(", ") || "no starts"),
        );
      setResult({
        issues,
        peak: run.depth,
        completed: run.settled.filter((e) => e.outcome === "completed").length,
        skipped: run.settled.filter((e) => e.outcome === "skipped").length,
        starts: starts.length,
        currentMs: run.currentAt === undefined ? null : Math.round(run.currentAt - run.started),
        blockedMs: Math.round((run.released ?? performance.now()) - run.started),
        releaseMs: run.released !== undefined ? Math.round(run.released - run.lastSettled) : null,
      });
      setProgress("Finished");
    } catch (error) {
      if (probe.current === run) {
        setFailure(error instanceof Error ? error.message : "Could not run case");
        setProgress("Stopped");
        actions.replaceFromSync(initial);
      }
    } finally {
      if (probe.current === run) {
        run.unsubscribe?.();
        probe.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <section className={classes.bench} aria-label="Match stress">
      <aside className={classes.library}>
        <div className={classes.tools}>
          <div className={classes.heading}>
            <h2>Match stress</h2>
            <span>{MATCH_STRESS_CASES.length} cases</span>
          </div>
        </div>
        <div className={classes.list + " " + styles.list}>
          {MATCH_STRESS_CASES.map((item) => (
            <button
              type="button"
              key={item.id}
              data-stress-case={item.id}
              aria-pressed={scenario === item}
              disabled={busy}
              onClick={() => choose(item)}
            >
              {item.title}
            </button>
          ))}
        </div>
        <p className={classes.totals}>Cyberpunk events · Local playback</p>
      </aside>
      <div className={classes.viewer}>
        <header className={classes.viewerHead}>
          <div>
            <span className={classes.category}>Shared playback queue</span>
            <h2>{scenario.title}</h2>
          </div>
          <div className={classes.commands}>
            {busy ? (
              <button type="button" onClick={() => choose(scenario)}>
                <IconPlayerStopFilled size={15} />
                Stop
              </button>
            ) : (
              <button
                type="button"
                data-testid="stress-run"
                className={classes.primary}
                onClick={play}
              >
                <IconPlayerPlayFilled size={15} />
                {result ? "Replay" : "Run"}
              </button>
            )}
          </div>
        </header>
        <p className={classes.description}>
          {instant && scenario.id !== "burst"
            ? scenario.id === "sync"
              ? "Replace four pending updates before instant playback. Reject a stale packet."
              : "Motion is off. Four updates settle instantly without testing the live backlog threshold."
            : scenario.description}
        </p>
        <div
          ref={stage}
          className={classes.stage}
          data-testid="stress-board"
          data-version={state.presentationVersion}
          data-settled={state.settledVersion}
          data-authority={state.authoritativeVersion}
          data-input={gate.canDispatch() ? "ready" : "blocked"}
        >
          <div className={classes.row + " " + styles.row}>
            {zones.map((zone) => {
              const ref = { kind: "zone", id: "p-" + zone, ownerId: unit.ownerId } as const;
              return (
                <AnimatedZoneSlot key={zone} animationRef={ref} className={classes.zone}>
                  <span className={classes.zoneLabel}>{zone}</span>
                  <Presence>
                    {state.presentationState === zone && (
                      <AnimatedEntitySlot
                        key={unit.id}
                        entity={unit}
                        zoneRef={ref}
                        density="normal"
                        data-zone={zone}
                        className={classes.cardSlot}
                      >
                        <FixtureCard entity={unit} density="normal" />
                      </AnimatedEntitySlot>
                    )}
                  </Presence>
                </AnimatedZoneSlot>
              );
            })}
          </div>
        </div>
        <div className={classes.line}>
          <span role="status">{progress}</span>
          <span>Input {gate.canDispatch() ? "ready" : "blocked"}</span>
        </div>
        <div className={classes.metrics}>
          <span>
            Board{" "}
            <b>
              {state.presentationVersion} / {state.authoritativeVersion}
            </b>
          </span>
          <span>
            {result ? "Peak queue" : "Queued"} <b>{result?.peak ?? status.queuedCount}</b>
          </span>
          {result && (
            <>
              <span>
                Completed <b>{result.completed}</b>
              </span>
              <span>
                Skipped <b>{result.skipped}</b>
              </span>
              <span>
                Sound starts <b>{result.starts}</b>
              </span>
              <span title="Time until the displayed version matches the latest update, as checked by Cyberpunk">
                Board current{" "}
                <b>{result.currentMs === null ? "Pending" : result.currentMs + " ms"}</b>
              </span>
              <span title="Total time until the shared animation command gate opens">
                Input blocked <b>{result.blockedMs} ms</b>
              </span>
              <span title="Delay from the final settlement until the shared command gate opens">
                Release delay{" "}
                <b>{result.releaseMs === null ? "Locked" : result.releaseMs + " ms"}</b>
              </span>
            </>
          )}
        </div>
        {failure && (
          <p className={classes.report} data-testid="stress-result" data-result="failed">
            <strong>Failed</strong>
            {failure}
          </p>
        )}
        {result && (
          <p
            className={classes.report}
            data-testid="stress-result"
            data-result={result.issues.length ? "failed" : instant ? "instant" : "passed"}
          >
            <strong>{result.issues.length ? "Failed" : instant ? "Instant" : "Passed"}</strong>
            {result.issues.join(" · ") ||
              "Board current · Queue clear · " +
                (muted ? "Muted" : result.starts ? "Sound starts verified" : "No stale sounds")}
          </p>
        )}
      </div>
    </section>
  );
}
