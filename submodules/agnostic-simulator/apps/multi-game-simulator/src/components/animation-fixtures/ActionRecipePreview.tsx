import {
  IconCheck,
  IconPlayerPlayFilled,
  IconPlayerStopFilled,
  IconRotateClockwise,
  IconX,
} from "@tabler/icons-react";
import type { AnimationStepV2, SimulatorAudioCueId } from "@tcg/protocol/animations";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import {
  ACTION_PRESENTATIONS,
  type PresentedAction,
} from "@tcg/simulator-presentation/action-recipes";
import { usePresentationSettings } from "@tcg/simulator-presentation/settings";
import {
  initSimulatorSoundService,
  playSimulatorSound,
} from "@tcg/simulator-presentation/audio/sound-service";
import {
  ActionFeedbackOverlay,
  DamageStrikeOverlay,
  hasLocalActionFeedback,
  type ActionFeedback,
  type DamageStrike,
} from "@tcg/simulator-presentation/effects";
import type { AnimationSpeed } from "@tcg/simulator-runtime/animation";
import {
  AnimatedEntitySlot,
  AnimatedZoneSlot,
  createSimulatorAnimationScope,
  type SimulatorEntityVisualProps,
} from "@tcg/simulator-ui";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSimulatorCueScheduler } from "../../simulator/audio/useSimulatorCueScheduler";
import { compareCues, observeCueStarts, type CueTiming, type CueTarget } from "./cue-audit";
import { PlaybackQuality, needsReview } from "./PlaybackQuality";
import classes from "./ActionRecipePreview.module.css";

const labels = {
  damage: "Damage strike",
  buff: "Buff",
  debuff: "Debuff",
  statusApply: "Apply status",
  statusRemove: "Remove status",
  preventDamage: "Prevent damage",
  shuffle: "Shuffle",
  counter: "Counter effect",
  ownership: "Change control",
  attach: "Attach",
  detach: "Detach",
  heal: "Heal",
  lifeLoss: "Life loss",
  resourceGain: "Gain resource",
  resourceSpend: "Spend resource",
  draw: "Draw",
  move: "Move",
  recycle: "Recycle",
  banish: "Banish",
  discard: "Discard",
  play: "Play",
  summon: "Summon",
  channel: "Channel",
  destroy: "Destroy",
  ready: "Ready",
  exhaust: "Exhaust",
  reveal: "Reveal",
  choose: "Choose",
} satisfies Record<PresentedAction, string>;

interface PreviewCase {
  id: string;
  action: PresentedAction;
  label: string;
  contacts: number;
}

export const ACTION_PREVIEW_CASES: readonly PreviewCase[] = (
  Object.keys(ACTION_PRESENTATIONS) as PresentedAction[]
).flatMap<PreviewCase>((action) => {
  const item = { id: action, action, label: labels[action], contacts: 1 };
  return action === "damage"
    ? [
        item,
        { ...item, id: "local", label: "Local impact" },
        { ...item, id: "double", label: "Two damage hits", contacts: 2 },
        { ...item, id: "grouped", label: "Grouped hits", contacts: 2 },
      ]
    : [item];
});

interface Settings {
  speed: AnimationSpeed;
  reduced: boolean;
  muted: boolean;
}

interface Result {
  status: "passed" | "failed";
  contacts: number;
  elapsedMs: number;
  message?: string;
  sync: CueTiming[];
}

interface Playback {
  id: number;
  item: PreviewCase;
  signal: AbortSignal;
  cue: (cue: SimulatorAudioCueId) => void;
  done: () => void;
  error: (error: unknown) => void;
}

function ActionCard({ entity }: Pick<SimulatorEntityVisualProps, "entity">) {
  const hidden = entity.face === "hidden";
  return (
    <div className={classes.card} data-role={hidden ? "hidden" : entity.id} aria-hidden>
      <svg viewBox="0 0 100 140" fill="none" stroke="currentColor">
        <path d="M12 5H88L95 12V128L88 135H12L5 128V12Z" opacity=".55" />
        <path d="M50 17 89 70 50 123 11 70Z M50 5V135 M5 70H95" opacity=".35" />
        <circle cx="50" cy="70" r="32" opacity=".5" strokeDasharray="1 3" />
        <circle cx="50" cy="70" r="26" />
        <path
          d="M50 38 57 63 77 70 57 77 50 102 43 77 23 70 43 63Z"
          fill="currentColor"
          opacity=".2"
        />
        {!hidden &&
          (entity.id === "source" ? (
            <path d="M50 49 63 70 50 91 37 70Z M50 58 57 70 50 82 43 70Z" strokeWidth="2" />
          ) : (
            <path
              d="M50 52 66 59 64 74 59 82 50 89 41 82 36 74 34 59Z M50 58V82 M40 63 50 67 60 63"
              strokeWidth="2"
            />
          ))}
        <path d="M13 14h12m50 0h12M13 126h12m50 0h12" strokeWidth="2" />
      </svg>
    </div>
  );
}

function entityFor(_state: boolean, id: string, face: "public" | "hidden"): SimulatorEntity {
  return {
    id,
    title: id,
    face,
    subtitle: "",
    kind: "card",
    ownerId: "fixture",
    states: [],
    stats: [],
    traits: [],
  };
}

const Scope = createSimulatorAnimationScope<boolean>();
const from = { kind: "zone", id: "origin" } as const;
const to = { kind: "zone", id: "destination" } as const;
const source = { kind: "entity", id: "source" } as const;

function actionStep(action: PresentedAction): AnimationStepV2 {
  const { cue: audioCue, recipe } = ACTION_PRESENTATIONS[action];
  const base = { id: action, audioCue };
  if (action === "choose")
    return { ...base, type: "emphasize", at: source, style: "pulse", label: "Chosen" };
  if (recipe === "orient" || action === "reveal")
    return {
      ...base,
      type: "entityStateChange",
      entity: source,
      at: source,
      change: action === "reveal" ? "face" : "orientation",
      sourceFace: action === "reveal" ? "hidden" : "public",
      destinationFace: "public",
      fromRotationDeg: action === "ready" ? 90 : 0,
      toRotationDeg: action === "exhaust" ? 90 : 0,
    };
  return {
    ...base,
    type: "entityTransfer",
    entity: source,
    from,
    to,
    sourceFace: action === "draw" || action === "summon" ? "hidden" : "public",
    destinationFace: ["recycle", "banish", "destroy"].includes(action) ? "hidden" : "public",
  };
}

// The same registered slots and driver as the simulator. The preview observes
// their lifecycle, including a missing visual, independently of scheduled cues.
function PlanStage({ playback, instant }: { playback: Playback; instant: boolean }) {
  const { item, signal, error } = playback;
  const actions = Scope.useActions();
  const after = Scope.useState().presentationState;
  const step = useMemo(() => actionStep(item.action), [item]);
  useEffect(() => {
    // Let registration finish and avoid enqueuing into a discarded StrictMode mount.
    const frame = requestAnimationFrame(() => {
      if (signal.aborted) return;
      const accepted = actions.enqueue({
        version: 1,
        state: true,
        source: "local",
        plan: { id: item.id, version: 2, steps: [step] },
      });
      if (!accepted) error("The animation driver rejected the plan.");
    });
    return () => cancelAnimationFrame(frame);
  }, [actions, error, item, signal, step]);
  const { phase } = Scope.useStatus();
  useEffect(() => {
    if (instant || phase !== "running") return;
    const selector =
      step.type === "entityTransfer"
        ? '[data-animation-transfer-entity="source"]'
        : step.type === "entityStateChange"
          ? "[data-animation-state-change]"
          : '[data-animation-overlay="emphasize"]';
    const frame = requestAnimationFrame(() => {
      if (!document.querySelector(selector)) error("The driver did not mount the visual.");
    });
    return () => cancelAnimationFrame(frame);
  }, [phase, instant, error, step.type]);
  const moving = step.type === "entityTransfer";
  const face =
    moving || step.type === "entityStateChange"
      ? after
        ? step.destinationFace
        : step.sourceFace
      : "public";
  const rotated = item.action === (after ? "exhaust" : "ready");
  const card = entityFor(false, source.id, face);
  const moved = after && moving;
  return (
    <>
      {[from, to].map((zone) => (
        <AnimatedZoneSlot key={zone.id} animationRef={zone} className={classes.slot}>
          {(zone === to) === moved && (
            <AnimatedEntitySlot
              entity={card}
              zoneRef={zone}
              density="normal"
              className={classes.surface}
            >
              <div
                className={classes.surface}
                style={{ transform: rotated ? "rotate(90deg)" : undefined }}
              >
                <ActionCard entity={card} />
              </div>
            </AnimatedEntitySlot>
          )}
        </AnimatedZoneSlot>
      ))}
    </>
  );
}

function PlanPreview({ playback, speed }: { playback: Playback; speed: AnimationSpeed }) {
  const { scheduleAnimationSteps, cancelScheduledCues } = useSimulatorCueScheduler(playback.cue);
  return (
    <Scope.Root
      sessionKey={String(playback.id)}
      initialState={false}
      initialVersion={0}
      projection={{ getEntity: entityFor, getZone: () => null }}
      entityRenderer={ActionCard}
      viewerSeatId="fixture"
      animationSpeed={speed}
      onScheduleAudio={(cues) => {
        for (const cue of cues) {
          if (!cue.startAtMs) playback.cue(cue.cue);
          else scheduleAnimationSteps([cue]);
        }
      }}
      onCancelAudio={cancelScheduledCues}
      onTransitionSettled={({ outcome }) =>
        outcome === "completed" ? playback.done() : playback.error("Playback was skipped.")
      }
    >
      <PlanStage playback={playback} instant={speed === "off"} />
    </Scope.Root>
  );
}

function EffectStage({
  playback,
  speed,
  reduced,
}: {
  playback: Playback | null;
  speed: AnimationSpeed;
  reduced: boolean;
}) {
  const sourceCard = useRef<HTMLDivElement>(null);
  const targetCard = useRef<HTMLDivElement>(null);
  const [effect, setEffect] = useState<DamageStrike | ActionFeedback[]>();
  useLayoutEffect(() => {
    if (!playback) return;
    const { item, id } = playback;
    const target = targetCard.current;
    const stage = target?.parentElement;
    const origin = sourceCard.current?.getBoundingClientRect();
    const parent = stage?.getBoundingClientRect();
    const rect = target?.getBoundingClientRect();
    if (!target || !parent || !rect?.width || !rect.height || !origin?.width) {
      playback.error("Missing source or target card.");
      return;
    }
    const left = rect.left - parent.left,
      top = rect.top - parent.top;
    const x = left + rect.width / 2,
      y = top + rect.height / 2;
    const start = {
      x: origin.left - parent.left + origin.width / 2,
      y: origin.top - parent.top + origin.height / 2,
    };
    if (item.action === "damage") {
      const first = { x, y, amount: 2, impactElement: target };
      const grouped = item.id === "grouped";
      setEffect({
        key: id,
        fromX: start.x,
        fromY: start.y,
        localImpacts: item.id !== "damage",
        sequentialTargets: item.contacts > 1,
        targets: grouped
          ? [
              { ...first, group: 0, origin: start },
              { ...start, amount: 1, group: 0, impactElement: sourceCard.current ?? undefined },
              { ...first, amount: 1, group: 1 },
            ]
          : item.id === "double"
            ? [first, { ...first, amount: 1 }]
            : [first],
      });
    } else {
      const { recipe } = ACTION_PRESENTATIONS[item.action];
      const delta = ["debuff", "lifeLoss", "resourceSpend"].includes(item.action) ? -2 : 2;
      setEffect([
        {
          id: String(id),
          action: item.action,
          rect: { left, top, width: rect.width, height: rect.height },
          origin: recipe === "stat" || recipe === "status" ? start : undefined,
          label: recipe === "stat" ? (delta > 0 ? "+2" : "−2") : undefined,
          value: recipe === "stat" ? { from: 5, to: 5 + delta, x, y } : undefined,
        },
      ]);
    }
  }, [playback]);
  return (
    <>
      <div className={classes.slot} ref={sourceCard}>
        <ActionCard entity={entityFor(false, "source", "public")} />
      </div>
      <div className={classes.slot} ref={targetCard} aria-label="Action target">
        <ActionCard entity={entityFor(false, "target", "public")} />
      </div>
      {playback &&
        effect &&
        (Array.isArray(effect) ? (
          <ActionFeedbackOverlay
            entries={effect}
            signal={playback.signal}
            speed={speed}
            reduced={reduced}
            onCue={playback.cue}
            onDone={playback.done}
            onError={playback.error}
          />
        ) : (
          <DamageStrikeOverlay
            strike={effect}
            signal={playback.signal}
            speed={speed}
            reduced={reduced}
            onImpact={() => playback.cue("combat.hit")}
            onDone={playback.done}
            onError={playback.error}
          />
        ))}
    </>
  );
}

export function ActionRecipePreview(settings: Partial<Settings>) {
  const inherited = usePresentationSettings();
  const {
    speed = inherited.speed,
    reduced = inherited.reducedMotion,
    muted = !inherited.soundEnabled,
  } = settings;
  const [soundError, setSoundError] = useState(false);
  const [selected, setSelected] = useState(ACTION_PREVIEW_CASES[0]!);
  const [active, setActive] = useState<Playback | null>(null);
  const [settledPlan, setSettledPlan] = useState<Playback | null>(null);
  const [results, setResults] = useState<Record<string, Result>>({});
  const [count, setCount] = useState(0);
  const [progress, setProgress] = useState("");
  const sequence = useRef(0);
  const running = useRef<AbortController | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const displayed = active ?? settledPlan;

  const stop = useCallback(() => {
    running.current?.abort();
    running.current = null;
    setActive(null);
    setProgress("Stopped");
  }, []);
  useLayoutEffect(() => {
    setResults({});
    setActive(null);
    setProgress("");
    setCount(0);
    setSettledPlan(null);
    return () => {
      running.current?.abort();
      running.current = null;
    };
  }, [speed, reduced, muted]);

  useEffect(() => {
    const visibility = () => {
      if (!document.hidden) return;
      if (active) stop();
      else running.current?.abort();
    };
    document.addEventListener("visibilitychange", visibility);
    return () => document.removeEventListener("visibilitychange", visibility);
  }, [active, stop]);

  function run(items: readonly PreviewCase[]) {
    running.current?.abort();
    setSettledPlan(null);
    setResults((previous) => {
      if (items.length > 1) return {};
      const next = { ...previous };
      for (const item of items) delete next[item.id];
      return next;
    });
    const controller = new AbortController();
    running.current = controller;
    const { signal } = controller;
    setSoundError(false);
    if (!muted) {
      // Resume within the gesture, but a pending recording must never block motion.
      void initSimulatorSoundService().catch(() => {
        if (!signal.aborted) setSoundError(true);
      });
    }

    function next(index: number) {
      if (signal.aborted) return;
      const item = items[index];
      if (!item) {
        setActive(null);
        setProgress(items.length > 1 ? `Settled · ${items.length} cases checked` : "Settled");
        return;
      }
      const id = ++sequence.current;
      const started = performance.now();
      const cues: SimulatorAudioCueId[] = [];
      const contacts: CueTarget[] = [];
      const audio = speed === "off" || reduced ? null : observeCueStarts(started);
      let settled = false;
      let frame = 0;
      const timeout = window.setTimeout(
        () => void finish("No settle callback within 5 seconds."),
        5000,
      );
      const cancel = () => {
        audio?.close();
        clearTimeout(timeout);
        cancelAnimationFrame(frame);
      };
      signal.addEventListener("abort", cancel, { once: true });
      const finish = async (error?: string) => {
        if (signal.aborted || settled) return;
        settled = true;
        clearTimeout(timeout);
        const elapsedMs = Math.round(performance.now() - started);
        // Keep listening to a cold recording after the visual settles, without
        // extending the measured duration or leaking its sound into the next hit.
        const deadline = performance.now() + 500;
        while (
          audio &&
          !error &&
          !signal.aborted &&
          audio.starts.length < contacts.length &&
          performance.now() < deadline
        ) {
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        }
        audio?.close();
        if (signal.aborted) return;
        const issues: string[] = [];
        const sync = audio ? compareCues(contacts, audio.starts, issues) : [];
        const expected = ACTION_PRESENTATIONS[item.action].cue;
        const message =
          error ??
          (cues.some((cue) => cue !== expected)
            ? `Expected ${expected}. Received ${cues.join(", ")}.`
            : cues.length !== item.contacts
              ? `${cues.length < item.contacts ? "Missing" : "Duplicate"} cue. Received ${cues.length} of ${item.contacts}.`
              : issues[0]);
        if (
          index + 1 === items.length &&
          !message &&
          item.action !== "damage" &&
          !hasLocalActionFeedback(item.action)
        ) {
          // Keep the actual resting pose visible until the next preview.
          setSettledPlan(playback);
        }
        setResults((previous) => ({
          ...previous,
          [item.id]: {
            status: message ? "failed" : "passed",
            message,
            contacts: cues.length,
            elapsedMs,
            sync,
          },
        }));
        frame = requestAnimationFrame(() => {
          signal.removeEventListener("abort", cancel);
          next(index + 1);
        });
      };
      const playback: Playback = {
        id,
        item,
        signal,
        cue(cue) {
          if (signal.aborted || settled) return;
          cues.push(cue);
          setCount(cues.length);
          if (muted) return;
          contacts.push({
            cue,
            at: performance.now() - started,
            reference: item.action === "damage" ? "impact" : "cue callback",
          });
          // Settings changes abort the batch, including a pending download.
          playSimulatorSound(cue, () => !signal.aborted && sequence.current === id);
        },
        done() {
          // Instant plans settle the store before they dispatch their zero-delay cues.
          queueMicrotask(() => void finish());
        },
        error(error) {
          void finish(String(error));
        },
      };
      setSelected(item);
      setCount(0);
      setProgress(items.length > 1 ? `Playing ${index + 1} of ${items.length}` : "Playing");
      setActive(playback);
      const row = list.current?.querySelector<HTMLElement>(`[data-action-case="${item.id}"]`);
      if (row && list.current) {
        const container = list.current;
        if (
          row.offsetTop < container.scrollTop ||
          row.offsetTop + row.offsetHeight > container.scrollTop + container.clientHeight
        )
          container.scrollTop = row.offsetTop - container.clientHeight / 2;
      }
    }
    next(0);
  }

  const result = results[selected.id];
  const recipe = ACTION_PRESENTATIONS[selected.action];
  const completed = Object.values(results);
  const failed = completed.filter((info) => info.status === "failed").length;
  const flagged = completed.filter((info) => !info.message && needsReview(info)).length;
  return (
    <section
      className={classes.panel}
      aria-labelledby="action-heading"
      data-action-bench
      data-playing={!!active}
    >
      <header className={classes.heading}>
        <div>
          <h2 id="action-heading">Shared action feedback</h2>
          <p>
            Compare sound starts with impact and cue callbacks for {ACTION_PREVIEW_CASES.length}{" "}
            cases.
          </p>
        </div>
        <div className={classes.controls}>
          <button type="button" onClick={() => run(ACTION_PREVIEW_CASES)} disabled={!!active}>
            <IconPlayerPlayFilled size={15} /> Run all
          </button>
          <button type="button" disabled={!active} onClick={stop}>
            <IconPlayerStopFilled size={14} /> Stop
          </button>
        </div>
      </header>
      {soundError && <p role="alert">Sound could not start. Cue checks still run.</p>}
      <div className={classes.content}>
        <div className={classes.preview}>
          <div className={classes.title}>
            <strong>{selected.label}</strong>
            <span>{recipe.recipe}</span>
          </div>
          <div className={classes.stage} data-action-stage>
            {displayed &&
            displayed.item.action !== "damage" &&
            !hasLocalActionFeedback(displayed.item.action) ? (
              <PlanPreview
                key={displayed.id}
                playback={displayed}
                speed={reduced ? "off" : speed}
              />
            ) : (
              <EffectStage
                key={active?.id ?? "idle"}
                playback={active}
                speed={speed}
                reduced={reduced}
              />
            )}
          </div>
          <div className={classes.readouts}>
            <div>
              <span>Cue</span>
              <code>{recipe.cue}</code>
            </div>
            <div>
              <span>{selected.action === "damage" ? "Damage contacts" : "Contacts"}</span>
              <b>
                {count} / {selected.contacts}
              </b>
            </div>
            <div>
              <span>Elapsed</span>
              <b>{!active && result ? `${result.elapsedMs} ms` : "—"}</b>
            </div>
          </div>
          {!active && result?.sync.length ? (
            <div className={classes.measurements}>
              <PlaybackQuality sync={result.sync} />
            </div>
          ) : null}
          <div className={classes.footer}>
            <div role="status" data-action-progress>
              {progress || "Ready"}
              {result && progress === "Settled"
                ? result.message
                  ? " · " + result.message
                  : needsReview(result)
                    ? " · Check timing"
                    : " · Passed"
                : ""}
            </div>
            <button type="button" onClick={() => run([selected])} disabled={!!active}>
              <IconRotateClockwise size={16} /> Replay
            </button>
          </div>
        </div>
        <div className={classes.catalog}>
          <div className={classes.tally}>
            <strong>Actions</strong>
            <span data-action-totals>
              {completed.length - failed - flagged} passed · {failed} failed
              {!!flagged && " · " + flagged + (flagged === 1 ? " timing alert" : " timing alerts")}
            </span>
          </div>
          <div className={classes.list} ref={list}>
            {ACTION_PREVIEW_CASES.map((item, index) => {
              const info = results[item.id];
              const playing = active?.item === item;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={item.label}
                  aria-description={
                    playing
                      ? "Playing"
                      : (info?.message ??
                        (info
                          ? `${needsReview(info) ? "Check timing" : "Passed"}. ${info.contacts} of ${item.contacts} contacts in ${info.elapsedMs} milliseconds.`
                          : undefined))
                  }
                  disabled={!!active}
                  onClick={() => run([item])}
                  data-action-case={item.id}
                  data-review={info && !info.message && needsReview(info)}
                  data-result={playing ? "playing" : (info?.status ?? "idle")}
                  aria-current={selected === item ? "true" : undefined}
                >
                  <span className={classes.index}>{String(index + 1).padStart(2, "0")}</span>
                  <span>{item.label}</span>
                  <span className={classes.state}>
                    {playing ? (
                      "Playing"
                    ) : !info ? (
                      <IconPlayerPlayFilled size={13} />
                    ) : info.message ? (
                      <>
                        <IconX size={15} /> Failed
                      </>
                    ) : needsReview(info) ? (
                      "Check timing"
                    ) : (
                      <>
                        <IconCheck size={15} /> {info.contacts}/{item.contacts} · {info.elapsedMs}{" "}
                        ms
                      </>
                    )}
                  </span>
                  {!playing && info?.message && <small>{info.message}</small>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
