import { Fragment, useEffect, useEffectEvent, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import { compileAnimationPlan, type AnimationSpeed } from "@tcg/simulator-runtime/animation";
import {
  useAnimationNode,
  useAnimationRuntime,
  useOptionalAnimationRuntime,
  AnimatedEntitySlot,
  AnimatedZoneSlot,
  AnimationAnchor,
  createSimulatorAnimationScope,
  simulatorBoardCenterAnimationRef,
  type SimulatorEntityVisualProps,
} from "@tcg/simulator-ui";
import { CINEMATIC_RECIPES, cinematicFixturePlan, type CinematicRecipe } from "./cinematic-recipes";
import {
  initSimulatorSoundService,
  playSimulatorSound,
} from "@tcg/simulator-presentation/audio/sound-service";
import { useSimulatorCueScheduler } from "../../simulator/audio/useSimulatorCueScheduler";
import {
  IconPlayerPlayFilled,
  IconRotateClockwise,
  IconSearch,
  IconCheck,
  IconX,
  IconPlayerStopFilled,
} from "@tabler/icons-react";
import { expectedSounds, observeMotion, type MotionResult } from "./motion-audit";
import { PlaybackQuality, needsReview } from "./PlaybackQuality";
import classes from "./CinematicBench.module.css";

interface BenchState {
  moved: boolean;
  hidden: boolean;
  rotated: boolean;
  enhanced: boolean;
  exited: readonly string[];
  values: Readonly<Record<string, number>>;
}
const initialState: BenchState = {
  moved: false,
  hidden: false,
  rotated: false,
  enhanced: false,
  exited: [],
  values: { "cinematic-source": 2, "cinematic-target": 8, "cinematic-other": 8 },
};
const Scope = createSimulatorAnimationScope<BenchState>();
const ids = ["cinematic-source", "cinematic-target", "cinematic-other", "cinematic-host"];

function getEntity(
  state: BenchState,
  id: string,
  face: "public" | "hidden",
): SimulatorEntity | null {
  if (!ids.includes(id)) return null;
  const hidden = face === "hidden" || (id === ids[0] && state.hidden);
  return {
    id,
    title: hidden
      ? "Hidden card"
      : id === ids[0]
        ? "Source"
        : id === ids[1]
          ? "Target A"
          : id === ids[2]
            ? "Target B"
            : "Host",
    subtitle: "",
    kind: "card",
    ownerId: "fixture",
    face: hidden ? "hidden" : "public",
    states: id === ids[0] && state.rotated ? ["rested"] : ["ready"],
    stats: [{ label: "Value", value: String(state.values[id] ?? 0) }],
    traits: id === ids[0] && state.enhanced ? ["enhanced"] : [],
    imageAspectRatio: 0.714,
  };
}

export function FixtureCard({ entity, presentation }: SimulatorEntityVisualProps) {
  const runtime = useOptionalAnimationRuntime();
  const delta =
    runtime?.activeTransition?.phase === "running"
      ? runtime.compiledPlan?.steps.find(
          (item) => item.step.type === "valueDelta" && item.step.subject.id === entity.id,
        )
      : undefined;
  const before = delta?.step.type === "valueDelta" ? delta.step.fromValue : undefined;
  return (
    <div
      className={classes.card}
      data-enhanced={entity.traits.includes("enhanced")}
      data-rested={entity.states.includes("rested")}
      data-face={entity.face}
      data-sim-entity-id={entity.id}
      style={{
        transform:
          (!presentation || presentation === "default") && entity.states.includes("rested")
            ? "rotate(90deg)"
            : undefined,
      }}
    >
      <svg
        data-animation-pixel-surface=""
        className={classes.cardArt}
        viewBox="0 0 100 140"
        aria-hidden
      >
        <rect width="100" height="140" fill="currentColor" />
        <circle cx="50" cy="50" r="31" fill="none" stroke="#fff7cd" opacity=".55" />
        {entity.face === "hidden" ? (
          <path
            d="M50 12 86 55 50 98 14 55Z M50 24 76 55 50 86 24 55Z M50 12V98 M14 55H86"
            fill="none"
            stroke="#e9c47b"
          />
        ) : (
          <>
            <circle cx="50" cy="50" r="21" fill="#ffdb99" />
            <path d="M0 64 18 42 39 70 69 36 100 63V140H0Z" fill="#19283b" opacity=".66" />
            <path d="M0 90 32 57 60 78 86 58 100 68V140H0Z" fill="#132134" />
            <path d="M0 80 36 89 100 70V140H0Z" fill="#0c1726" />
            <path d="M5 10H95M5 130H95M42 96H58" stroke="#fddc98" strokeWidth=".7" />
          </>
        )}
      </svg>
      <strong>{entity.title}</strong>
      {entity.face !== "hidden" && (
        <span className={classes.counter} aria-label={`${entity.title} value`}>
          {before !== undefined && delta ? (
            <>
              <motion.span
                className={classes.oldCounter}
                initial={{ opacity: 1 }}
                animate={{ opacity: 0 }}
                transition={{ delay: delta.startAtMs / 1000, duration: 0.08 }}
              >
                {before}
              </motion.span>
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: delta.startAtMs / 1000, duration: 0.08 }}
              >
                {entity.stats[0]?.value}
              </motion.span>
            </>
          ) : (
            entity.stats[0]?.value
          )}
        </span>
      )}
    </div>
  );
}

type Settings = { speed: AnimationSpeed; reduced: boolean; muted: boolean };
type ProbeRef = { current: ReturnType<typeof observeMotion> | null };

export function CinematicBench({ speed, reduced, muted }: Settings) {
  const probe = useRef<ReturnType<typeof observeMotion> | null>(null);
  const { scheduleAnimationSteps, cancelScheduledCues } = useSimulatorCueScheduler(
    playSimulatorSound,
    !muted,
  );
  return (
    <Scope.Root
      sessionKey="cinematic-bench"
      initialState={initialState}
      initialVersion={0}
      projection={{ getEntity, getZone: () => null }}
      entityRenderer={FixtureCard}
      viewerSeatId="fixture"
      animationSpeed={reduced ? "off" : speed}
      onScheduleAudio={scheduleAnimationSteps}
      onCancelAudio={cancelScheduledCues}
      onTransitionSettled={(event) => probe.current?.settled.push(event)}
    >
      <BenchControls speed={reduced ? "off" : speed} muted={muted} probe={probe} />
    </Scope.Root>
  );
}

function statesFor(recipe: CinematicRecipe): [BenchState, BenchState] {
  const before = { ...initialState.values },
    after = { ...initialState.values };
  for (const step of recipe.steps) {
    if (step.type === "valueDelta" && step.subject.kind === "entity") {
      if (step.fromValue !== undefined) before[step.subject.id] = step.fromValue;
      if (step.toValue !== undefined) after[step.subject.id] = step.toValue;
    }
  }
  return [
    { ...initialState, hidden: recipe.initiallyHidden ?? false, values: before },
    {
      moved: recipe.moved ?? false,
      hidden: recipe.hidden ?? false,
      rotated: recipe.rotation === 90,
      enhanced: recipe.enhanced ?? false,
      exited: recipe.exited ?? [],
      values: after,
    },
  ];
}

function checkBoard(board: HTMLElement, state: BenchState, missing: boolean) {
  const issues: string[] = [];
  for (const [index, id] of ids.slice(0, 3).entries()) {
    const cards = board.querySelectorAll<HTMLElement>('[data-sim-entity-id="' + id + '"]');
    const card = cards[0];
    const exited = state.exited.includes(id);
    if (missing && index > 0 && !exited) continue;
    if (cards.length !== 1 || !card) {
      issues.push(id + " × " + cards.length);
      continue;
    }
    const zone =
      index === 0
        ? state.moved
          ? "cinematic-destination"
          : "cinematic-origin"
        : exited
          ? "cinematic-discard"
          : "targets";
    const hidden = index === 0 && state.hidden;
    if (card.closest("[data-zone]")?.getAttribute("data-zone") !== zone)
      issues.push(id + " in wrong zone");
    if (
      card.dataset.face !== (hidden ? "hidden" : "public") ||
      card.dataset.rested !== String(index === 0 && state.rotated) ||
      card.dataset.enhanced !== String(index === 0 && state.enhanced)
    )
      issues.push(id + " state mismatch");
    const count = card.querySelector("[aria-label$=' value']")?.textContent;
    if (hidden ? count !== undefined : count !== String(state.values[id]))
      issues.push(id + " value mismatch");
    if (!card.getBoundingClientRect().width || getComputedStyle(card).visibility === "hidden")
      issues.push(id + " invisible");
  }
  return issues;
}

function committed() {
  return new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );
}
const categories = [...new Set(CINEMATIC_RECIPES.map((recipe) => recipe.category))];
function timing(recipe: CinematicRecipe, speed: AnimationSpeed) {
  return compileAnimationPlan(cinematicFixturePlan(recipe, recipe.id), speed);
}

function BenchControls({
  speed,
  muted,
  probe,
}: {
  speed: AnimationSpeed;
  muted: boolean;
  probe: ProbeRef;
}) {
  const [selected, setSelected] = useState(CINEMATIC_RECIPES[0]!);
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [missingTarget, setMissingTarget] = useState(false);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  function updateBusy(value: boolean) {
    running.current = value;
    setBusy(value);
  }
  const [progress, setProgress] = useState("Ready");
  const [results, setResults] = useState<Record<string, MotionResult>>({});
  const generation = useRef(0);
  const version = useRef(0);
  const stage = useRef<HTMLDivElement>(null);
  const actions = Scope.useActions();
  const runtime = useAnimationRuntime();
  const status = Scope.useStatus();
  const state = Scope.useState().presentationState ?? initialState;
  const boardRef = useAnimationNode(
    { kind: "anchor", id: "cinematic-board" },
    { presence: "present" },
  );

  // Read the latest selection without interrupting playback when a batch advances.
  const resetSelected = useEffectEvent(() => stop(false));
  useEffect(() => {
    function onVisibilityChange() {
      if (document.hidden && running.current) {
        resetSelected();
        setProgress("Stopped while hidden. Run again when visible.");
      }
    }
    resetSelected();
    setResults({});
    setProgress("Ready");
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      generation.current++;
      probe.current?.close();
      probe.current = null;
    };
  }, [actions, speed, muted, missingTarget, probe]);

  function select(recipe: CinematicRecipe) {
    setSelected(recipe);
    actions.replaceFromSync({ state: statesFor(recipe)[0], version: ++version.current });
    setProgress("Ready");
  }
  function stop(skip: boolean) {
    generation.current++;
    probe.current?.close();
    probe.current = null;
    if (skip) actions.skipActive("fixture-skip");
    else actions.replaceFromSync({ state: statesFor(selected)[0], version: ++version.current });
    updateBusy(false);
    setProgress(skip ? "Skipped · no result recorded" : "Reset");
  }

  async function run(recipes: readonly CinematicRecipe[]) {
    const runId = ++generation.current;
    updateBusy(true);
    setResults((previous) =>
      Object.fromEntries(
        Object.entries(previous).filter(([id]) => !recipes.some((recipe) => recipe.id === id)),
      ),
    );
    if (!muted) {
      setProgress("Preparing sounds");
      try {
        await initSimulatorSoundService();
      } catch {
        if (runId === generation.current) {
          setProgress("Audio unavailable. Retry or mute previews.");
          updateBusy(false);
        }
        return;
      }
    }
    for (const [index, recipe] of recipes.entries()) {
      if (runId !== generation.current) return;
      setSelected(recipe);
      setProgress("Playing " + (index + 1) + " / " + recipes.length);
      const [before, after] = statesFor(recipe);
      actions.replaceFromSync({ state: before, version: ++version.current });
      await committed();
      if (runId !== generation.current || !stage.current) return;
      const next = ++version.current;
      const plan = cinematicFixturePlan(recipe, "cinematic:" + next);
      const audit = observeMotion(
        stage.current,
        compileAnimationPlan(plan, speed),
        runtime.registry,
      );
      probe.current = audit;
      const accepted = actions.enqueue({
        state: after,
        version: next,
        plan,
        correlationId: plan.id,
        source: "local",
      });
      const settled = accepted && (await actions.whenIdle(10000)) === "idle";
      await committed();
      if (runId !== generation.current || !stage.current) return;
      if (settled) await audit.waitForFeedback(muted);
      if (runId !== generation.current || !stage.current) return;
      const issues = settled
        ? checkBoard(stage.current, after, missingTarget)
        : [accepted ? "Timed out" : "Plan rejected"];
      const result = audit.result({ muted, missing: missingTarget, issues });
      probe.current = null;
      setResults((previous) => ({ ...previous, [recipe.id]: result }));
      if (!settled) actions.replaceFromSync({ state: before, version: ++version.current });
    }
    setProgress("Finished " + recipes.length + " / " + recipes.length);
    updateBusy(false);
  }

  const filtered = CINEMATIC_RECIPES.filter(
    (recipe) =>
      (!category || category === recipe.category) &&
      (
        recipe.title +
        " " +
        recipe.category +
        " " +
        recipe.id +
        " " +
        recipe.steps.map((step) => step.type).join(" ")
      )
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const failed = CINEMATIC_RECIPES.filter((recipe) => results[recipe.id]?.status === "failed");
  const flagged = CINEMATIC_RECIPES.filter((recipe) => {
    const result = results[recipe.id];
    return result?.status === "passed" && needsReview(result);
  });
  const passed = Object.values(results).filter((r) => r.status === "passed").length;
  const total = Object.keys(results).length;
  const selectedResult = results[selected.id];
  const plan = timing(selected, speed);
  const sounds = expectedSounds(plan);
  // An instant update has no flight to own an exiting copy of the source.
  const Presence = speed === "off" ? Fragment : AnimatePresence;
  const source = getEntity(state, ids[0]!, "public")!;
  const renderCard = (entity: SimulatorEntity, zoneId?: string) => (
    <AnimatedEntitySlot
      key={entity.id}
      data-zone={zoneId ?? "targets"}
      entity={entity}
      density="normal"
      zoneRef={zoneId ? { kind: "zone", id: zoneId } : undefined}
      className={classes.cardSlot}
    >
      <FixtureCard entity={entity} density="normal" />
    </AnimatedEntitySlot>
  );

  return (
    <section
      className={classes.bench}
      aria-labelledby="cinematic-bench-heading"
      data-cinematic-bench
      data-playback-phase={status.phase ?? "idle"}
    >
      <aside className={classes.library}>
        <div className={classes.tools}>
          <div className={classes.heading}>
            <h2 id="cinematic-bench-heading">Motion library</h2>
            <span>{filtered.length} cases</span>
          </div>
          <label className={classes.search}>
            <IconSearch size={16} />
            <input
              aria-label="Search motion"
              placeholder="Search motion"
              type="search"
              value={query}
              disabled={busy}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <select
            aria-label="Motion category"
            value={category}
            disabled={busy}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <button
            type="button"
            className={classes.batch}
            data-testid="motion-run-all"
            disabled={busy || !filtered.length}
            onClick={() => void run(filtered)}
          >
            {query || category ? "Run filtered" : "Run all"} · {filtered.length}
          </button>
        </div>
        <div className={classes.list}>
          {!filtered.length && <p>No matching motion</p>}
          {filtered.map((recipe) => {
            const result = results[recipe.id];
            const preview = timing(recipe, speed);
            return (
              <button
                type="button"
                data-motion-case={recipe.id}
                data-result={result?.status ?? "untested"}
                data-review={flagged.includes(recipe)}
                aria-pressed={recipe.id === selected.id}
                key={recipe.id}
                disabled={busy}
                onClick={() => select(recipe)}
                title={result?.detail ?? recipe.description}
              >
                <span>{recipe.title}</span>
                <small>
                  {flagged.includes(recipe) ? (
                    "Timing"
                  ) : result?.status === "failed" ? (
                    <IconX aria-label="Failed" size={16} />
                  ) : result?.status === "passed" ? (
                    <IconCheck aria-label="Passed" size={16} />
                  ) : (
                    (result?.status ?? preview.primaryDurationMs + " ms")
                  )}
                </small>
              </button>
            );
          })}
        </div>
        <footer className={classes.totals} data-testid="motion-summary">
          <span>
            {passed - flagged.length} passed · {failed.length} failed ·{" "}
            {!!flagged.length &&
              flagged.length + (flagged.length === 1 ? " timing alert · " : " timing alerts · ")}
            {total === passed + failed.length
              ? CINEMATIC_RECIPES.length - total + " untested"
              : total - passed - failed.length + (missingTarget ? " diagnostic" : " instant")}
          </span>
          {flagged.length > 0 && (
            <button type="button" data-review disabled={busy} onClick={() => void run(flagged)}>
              Recheck timing · {flagged.length}
            </button>
          )}
          {failed.length > 0 && (
            <button type="button" disabled={busy} onClick={() => void run(failed)}>
              Retry failed
            </button>
          )}
        </footer>
      </aside>
      <div className={classes.viewer}>
        <header className={classes.viewerHead}>
          <div>
            <span className={classes.category}>{selected.category}</span>
            <h2>{selected.title}</h2>
          </div>
          <div className={classes.commands}>
            <button
              type="button"
              onClick={() => stop(false)}
              title="Reset board"
              aria-label="Reset board"
            >
              <IconRotateClockwise size={17} />
            </button>
            {busy ? (
              <button type="button" data-testid="motion-stop" onClick={() => stop(true)}>
                <IconPlayerStopFilled size={15} /> Skip &amp; stop
              </button>
            ) : (
              <button
                type="button"
                data-testid="motion-play"
                className={classes.primary}
                onClick={() => void run([selected])}
              >
                <IconPlayerPlayFilled size={15} />
                {selectedResult ? "Replay" : "Play"}
              </button>
            )}
          </div>
        </header>
        <p className={classes.description}>{selected.description}</p>
        <div ref={stage}>
          <div ref={boardRef} className={classes.stage} data-cinematic-stage>
            <AnimationAnchor
              animationRef={simulatorBoardCenterAnimationRef}
              style={{ position: "absolute", left: "50%", top: "50%", width: 1, height: 1 }}
            />
            <div className={classes.row}>
              {!missingTarget && (
                <>
                  <Presence>
                    {!state.exited.includes(ids[1]!) &&
                      renderCard(getEntity(state, ids[1]!, "public")!)}
                    {!state.exited.includes(ids[2]!) &&
                      renderCard(getEntity(state, ids[2]!, "public")!)}
                  </Presence>
                </>
              )}
              {missingTarget && <span className={classes.muted}>Target nodes removed</span>}
            </div>
            <div className={classes.row}>
              <AnimatedZoneSlot
                animationRef={{ kind: "zone", id: "cinematic-origin" }}
                className={classes.zone}
              >
                <span className={classes.zoneLabel}>Origin</span>
                <Presence>{!state.moved && renderCard(source, "cinematic-origin")}</Presence>
              </AnimatedZoneSlot>
              <AnimatedZoneSlot
                animationRef={{ kind: "zone", id: "cinematic-destination" }}
                className={classes.zone}
              >
                <span className={classes.zoneLabel}>Destination</span>
                {selected.renderHost && (
                  <div className={classes.host}>
                    {renderCard(getEntity(state, ids[3]!, "public")!)}
                  </div>
                )}
                <Presence>{state.moved && renderCard(source, "cinematic-destination")}</Presence>
              </AnimatedZoneSlot>
            </div>
            <AnimatedZoneSlot
              animationRef={{ kind: "zone", id: "cinematic-discard" }}
              className={classes.discard}
            >
              <span className={classes.zoneLabel}>Discard</span>
              <Presence>
                {state.exited.map((id) =>
                  renderCard(getEntity(state, id, "public")!, "cinematic-discard"),
                )}
              </Presence>
            </AnimatedZoneSlot>
          </div>
        </div>
        <div className={classes.line}>
          <p data-cinematic-progress aria-live="polite">
            {progress} · {status.phase ?? "idle"}
          </p>
          <label>
            <input
              type="checkbox"
              checked={missingTarget}
              disabled={busy}
              onChange={(event) => setMissingTarget(event.target.checked)}
            />{" "}
            Remove targets
          </label>
        </div>
        <div className={classes.metrics}>
          <span>
            Motion <b>{plan.primaryDurationMs} ms</b>
          </span>
          <span>
            Reflow <b>{plan.reflowDurationMs} ms</b>
          </span>
          <span>
            Sound{" "}
            <b>
              {muted
                ? "Muted"
                : sounds.map((s) => s.cue + " @ " + s.at + " ms").join(" · ") || "None"}
            </b>
          </span>
        </div>
        <p
          data-testid="motion-result"
          data-review={flagged.includes(selected)}
          className={classes.report}
          data-result={selectedResult?.status ?? "untested"}
        >
          {selectedResult ? (
            <>
              <strong>
                {flagged.includes(selected)
                  ? "Check timing"
                  : selectedResult.status[0]!.toUpperCase() + selectedResult.status.slice(1)}{" "}
                · {selectedResult.elapsed} ms
              </strong>{" "}
              {selectedResult.detail}
            </>
          ) : busy ? (
            "Checking playback…"
          ) : missingTarget ? (
            "Diagnostic mode · targets removed"
          ) : speed === "off" ? (
            "Instant mode · check final state and sound"
          ) : (
            "Play to check frame timing, sound sync, final state and cleanup."
          )}
        </p>
        {selectedResult && <PlaybackQuality {...selectedResult} />}
      </div>
    </section>
  );
}
