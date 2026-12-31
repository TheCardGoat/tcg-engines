import {
  IconArrowUpRight,
  IconCheck,
  IconPlayerPlayFilled,
  IconPlayerStopFilled,
  IconRefresh,
  IconSearch,
  IconVolume,
  IconAlertTriangle,
} from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import {
  SIMULATOR_SOUND_PACKS,
  type SimulatorSoundPackId,
} from "@tcg/simulator-presentation/audio/sound-packs";
import {
  disposeSimulatorSoundService,
  getSimulatorSoundState,
  initSimulatorSoundService,
  restoreSimulatorSoundState,
  setSimulatorSoundPack,
  setSimulatorSoundVolume,
  type SimulatorSoundId,
} from "@tcg/simulator-presentation/audio/sound-service";
import { buildMountedHref } from "../../routes/router-paths";
import { SIMULATOR_SOUND_VOLUME_STORAGE_KEY } from "../../simulator/settings/simulator-settings";
import { AUDIO_CUE_FIXTURES, type AnimationFixtureGameId } from "./inventory";
import { auditionCue, sampleCount, SOUND_CUES, type SoundResult } from "./sound-audition";
import { SYNC_TARGET_MS } from "./cue-audit";
import styles from "./SoundBench.module.css";

const statusLabel = {
  pending: "Untested",
  playing: "Checking",
  started: "Started",
  fallback: "Fallback",
  error: "Failed",
  timeout: "Timed out",
  suppressed: "Suppressed",
};

type Results = Partial<Record<SimulatorSoundId, SoundResult>>;

function initialVolume() {
  const { volume } = getSimulatorSoundState();
  try {
    const saved = window.localStorage.getItem(SIMULATOR_SOUND_VOLUME_STORAGE_KEY);
    if (saved !== null && Number.isFinite(Number(saved)))
      return Math.max(0, Math.min(volume, Number(saved)));
  } catch {
    // Storage can be disabled. Never raise the current player volume on entry.
  }
  return volume;
}

export function SoundBench({ game }: { game: AnimationFixtureGameId }) {
  const [pack, setPack] = useState<SimulatorSoundPackId>("original");
  const [volume, setVolume] = useState(initialVolume);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<Results>({});
  const [active, setActive] = useState<SimulatorSoundId>();
  const [error, setError] = useState("");
  const current = useRef<AbortController | null>(null);
  const packVersion = useRef(0);

  function stop() {
    current.current?.abort();
    current.current = null;
    setActive(undefined);
  }
  function loadPack(id: SimulatorSoundPackId) {
    const version = ++packVersion.current;
    setError("");
    void setSimulatorSoundPack(id).catch(() => {
      if (version === packVersion.current) setError("Pack unavailable. Retry the sound check.");
    });
  }

  useEffect(() => {
    const previous = getSimulatorSoundState();
    setSimulatorSoundVolume(initialVolume());
    loadPack("original");
    const onVisibilityChange = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      current.current?.abort();
      packVersion.current++;
      restoreSimulatorSoundState(previous);
    };
  }, []);

  function selectPack(next: SimulatorSoundPackId) {
    if (next === pack) return;
    stop();
    setResults({});
    setPack(next);
    loadPack(next);
  }

  async function run(cues: readonly SimulatorSoundId[], checkVariants: boolean, retry = false) {
    stop();
    const controller = new AbortController();
    current.current = controller;
    setError("");
    setResults((previous) => {
      const next = { ...previous };
      for (const cue of cues) delete next[cue];
      return next;
    });
    if (retry) {
      // Clear failed asset entries before requesting this pack again.
      disposeSimulatorSoundService();
      loadPack(pack);
    }
    // Resume the context inside the user's gesture. Each cue waits for its own clip.
    void initSimulatorSoundService().catch(() => {
      if (!controller.signal.aborted)
        setError("Audio initialization failed. Retry the sound check.");
    });
    for (const cue of cues) {
      if (controller.signal.aborted) return;
      setActive(cue);
      await auditionCue(
        cue,
        checkVariants ? sampleCount(pack, cue) : 1,
        controller.signal,
        (result) => {
          if (!controller.signal.aborted)
            setResults((previous) => ({ ...previous, [cue]: result }));
        },
      );
    }
    if (!controller.signal.aborted) {
      current.current = null;
      setActive(undefined);
    }
  }

  const rows = SOUND_CUES.map((cue) => {
    const item = AUDIO_CUE_FIXTURES.find((entry) => entry.cue === cue);
    return {
      cue,
      role: item?.role ?? "Remind the player to act",
      fixture: item?.games[game],
      count: sampleCount(pack, cue),
    };
  });
  const selected = SIMULATOR_SOUND_PACKS.find(({ id }) => id === pack);
  const delays = SOUND_CUES.filter((cue) => (results[cue]?.latencyMs ?? 0) >= SYNC_TARGET_MS);
  const issues = SOUND_CUES.filter((cue) => results[cue] && results[cue]?.status !== "started");
  const fallbacks = issues.filter((cue) => results[cue]?.status === "fallback").length;
  const checked = Object.keys(results).length;
  const query = search.trim().toLowerCase();
  const shown = rows.filter(({ cue, role, fixture }) =>
    [
      cue,
      role,
      fixture?.fixture,
      fixture?.cards,
      fixture?.action,
      results[cue]?.detail,
      results[cue]?.status,
    ]
      .join(" ")
      .toLowerCase()
      .includes(query),
  );

  return (
    <section className={styles.bench} aria-label="Sound verification" data-testid="sound-bench">
      <div className={styles.controls}>
        <div className={styles.packs} role="group" aria-label="Sound pack">
          {SIMULATOR_SOUND_PACKS.map(({ id, label, description }) => (
            <button
              type="button"
              key={id}
              title={description}
              data-testid={`sound-pack-${id}`}
              aria-pressed={id === pack}
              onClick={() => selectPack(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className={styles.line}>
          <p>{selected?.description} Preview settings are temporary.</p>
          <label className={styles.volume}>
            <IconVolume size={16} aria-hidden /> Volume
            <input
              data-testid="sound-volume"
              aria-label="Preview volume"
              type="range"
              min="0"
              max="100"
              value={volume}
              onChange={(event) => {
                const level = Number(event.target.value);
                if (level === 0) stop();
                setVolume(level);
                setSimulatorSoundVolume(level);
              }}
            />
            <output>{volume}%</output>
          </label>
        </div>
      </div>
      <div className={styles.tools}>
        <div className={styles.line}>
          <label className={styles.search}>
            <IconSearch size={17} aria-hidden />
            <input
              aria-label="Search sounds"
              data-testid="sound-search"
              type="search"
              value={search}
              placeholder="Find a cue, action or recording"
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <div className={styles.actions}>
            <button
              type="button"
              data-testid="sound-run-all"
              className={styles.primary}
              disabled={!!active}
              onClick={() => void run(SOUND_CUES, true)}
            >
              <IconPlayerPlayFilled size={14} aria-hidden /> Run all
            </button>
            <button type="button" data-testid="sound-stop" disabled={!active} onClick={stop}>
              <IconPlayerStopFilled size={13} aria-hidden /> Stop
            </button>
            <button
              type="button"
              data-testid="sound-retry"
              disabled={!!active || (!issues.length && !error)}
              onClick={() => void run(issues.length ? issues : SOUND_CUES, true, true)}
            >
              <IconRefresh size={15} aria-hidden /> Retry
              {issues.length ? ` (${issues.length})` : ""}
            </button>
          </div>
        </div>
        <div
          className={styles.summary}
          data-testid="sound-summary"
          role="status"
          aria-live="polite"
        >
          <strong>
            {checked} / {SOUND_CUES.length} checked
          </strong>
          <span>{checked - issues.length} started</span>
          <span>{fallbacks} fallback</span>
          {!!delays.length && (
            <span>
              {delays.length} starts at {SYNC_TARGET_MS} ms or later
            </span>
          )}
          <span>{issues.length - fallbacks} failed or blocked</span>
          {active && <code>{active}</code>}
          {query && <span>{shown.length} shown</span>}
        </div>
        <progress value={checked} max={SOUND_CUES.length} aria-label="Audio checks completed" />
        {error && <p role="alert">{error}</p>}
        {volume === 0 && <p role="note">Muted. Raise the preview volume to hear sounds.</p>}
      </div>
      <div className={styles.list}>
        {shown.map(({ cue, role, fixture, count }) => {
          const result = results[cue];
          const status = result?.status ?? (cue === active ? "playing" : "pending");
          return (
            <article
              key={cue}
              data-audio-cue={cue}
              data-samples={count}
              data-current={active === cue}
              className={styles.row}
            >
              <button
                type="button"
                className={styles.play}
                data-testid={`play-audio-${cue}`}
                aria-label={`Play ${cue}`}
                title={`Play ${cue}`}
                onClick={() => void run([cue], false)}
              >
                <IconPlayerPlayFilled size={16} aria-hidden />
              </button>
              <div className={styles.name}>
                <code>{cue}</code>
                {count > 1 && <small>{count} variants</small>}
              </div>
              <div className={styles.description}>
                <span>{role}</span>
                {fixture?.route && (
                  <a
                    href={buildMountedHref(fixture.route)}
                    target="_blank"
                    rel="noopener"
                    title={fixture.action}
                    data-testid={`open-audio-${cue}`}
                  >
                    {fixture.fixture} · {fixture.cards}
                    <IconArrowUpRight size={13} aria-hidden />
                  </a>
                )}
              </div>
              <div
                className={styles.outcome}
                data-status={status}
                data-testid={`sound-result-${cue}`}
              >
                <strong>
                  {status === "started" ? (
                    <IconCheck size={15} aria-hidden />
                  ) : (
                    result && <IconAlertTriangle size={14} aria-hidden />
                  )}
                  {statusLabel[status]}
                  {result?.latencyMs !== undefined && (
                    <span
                      data-clock={result.clock}
                      data-delay={delays.includes(cue)}
                      title="Time from request to first signal. Shows the slowest sample when testing multiple variants."
                    >
                      {result.latencyMs} ms
                    </span>
                  )}
                </strong>
                {result?.clock && (
                  <small>
                    {result.clock === "callback"
                      ? "Callback only"
                      : result.clock === "render"
                        ? "Render estimate"
                        : "Output estimate"}
                  </small>
                )}
                {result && <small>{result.detail}</small>}
              </div>
            </article>
          );
        })}
        {!shown.length && (
          <div className={styles.empty}>
            No sound matches this search.{" "}
            <button type="button" onClick={() => setSearch("")}>
              Clear search
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
