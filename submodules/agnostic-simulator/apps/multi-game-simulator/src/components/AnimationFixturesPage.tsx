import { IconArrowLeft, IconCards, IconVolume, IconVolumeOff } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import type { AnimationSpeed } from "@tcg/simulator-runtime/animation";
import { disposeSimulatorSoundService } from "@tcg/simulator-presentation/audio/sound-service";
import { readLocalSimulatorSettings } from "../simulator/settings/simulator-settings";
import { buildMountedHref } from "../routes/router-paths";
import {
  ACTION_PREVIEW_CASES,
  ActionRecipePreview,
} from "./animation-fixtures/ActionRecipePreview";
import { CinematicBench } from "./animation-fixtures/CinematicBench";
import { MatchStressBench, MATCH_STRESS_CASES } from "./animation-fixtures/MatchStressBench";
import { CINEMATIC_RECIPES } from "./animation-fixtures/cinematic-recipes";
import {
  ANIMATION_FIXTURE_GAMES,
  type AnimationFixtureGameId,
} from "./animation-fixtures/inventory";
import { TRANSITION_FIXTURES, TransitionFixtures } from "./animation-fixtures/TransitionFixtures";
import { GameFixtures } from "./animation-fixtures/GameFixtures";
import { SoundBench } from "./animation-fixtures/SoundBench";
import { SOUND_CUES } from "./animation-fixtures/sound-audition";
import styles from "./AnimationFixturesPage.module.css";

const tabs = [
  ["motion", "Motion", CINEMATIC_RECIPES.length],
  ["actions", "Action effects", ACTION_PREVIEW_CASES.length],
  ["transitions", "Transitions", TRANSITION_FIXTURES.length],
  ["sounds", "Sounds", SOUND_CUES.length],
  ["stress", "Match stress", MATCH_STRESS_CASES.length],
  ["games", "Game fixtures", ANIMATION_FIXTURE_GAMES.length],
] as const;
type Tab = (typeof tabs)[number][0];
const speeds: readonly AnimationSpeed[] = ["slow", "normal", "fast", "off"];

function readLocation(search: string) {
  const params = new URLSearchParams(search);
  const game = ANIMATION_FIXTURE_GAMES.find(({ id }) => id === params.get("game"));
  const tab = tabs.find(([id]) => id === params.get("tab"));
  return {
    tab: tab?.[0] ?? (game ? ("games" as const) : ("motion" as const)),
    game: game?.id ?? ("cyberpunk" as const),
  };
}

export default function AnimationFixturesPage({
  onNavigate,
  search,
}: {
  search?: string;
  onNavigate: (path: string) => void;
}) {
  // The router commits history asynchronously. Show the view corresponding to
  // its committed URL. The standalone host only reports history via popstate.
  const [localView, setLocalView] = useState<ReturnType<typeof readLocation>>();
  const view = localView && search !== undefined ? readLocation(search) : localView;
  const { tab, game } = view ?? { tab: "motion", game: "cyberpunk" };
  const [speed, setSpeed] = useState<AnimationSpeed>("normal");
  const [muted, setMuted] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [systemReduced, setSystemReduced] = useState(false);

  useEffect(() => {
    const sync = () => setLocalView(readLocation(window.location.search));
    sync();
    try {
      setMuted(readLocalSimulatorSettings(window.localStorage).soundVolume === 0);
    } catch {
      setMuted(true);
    }
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const refresh = () => setSystemReduced(!!media?.matches);
    refresh();
    media?.addEventListener("change", refresh);
    window.addEventListener("popstate", sync);
    return () => {
      media?.removeEventListener("change", refresh);
      window.removeEventListener("popstate", sync);
      disposeSimulatorSoundService();
    };
  }, []);
  useEffect(() => {
    document.title = tabs.find(([id]) => id === tab)?.[1] + " · Animation playground";
  }, [tab]);

  const href = (next: Tab, id: AnimationFixtureGameId) => {
    const params = new URLSearchParams();
    if (next !== "games") params.set("tab", next);
    if (next === "games" || id !== "cyberpunk") params.set("game", id);
    return buildMountedHref("/animation-fixtures?" + params.toString());
  };
  const select = (tab: Tab, game: AnimationFixtureGameId) => {
    if (search === undefined) setLocalView({ tab, game });
    onNavigate(href(tab, game));
  };
  const settings = { speed, muted, reduced: systemReduced || reduced };
  return (
    <main
      className={styles.page}
      data-animation-fixture-ready={!!view}
      data-game="animation-fixtures"
    >
      <div className={styles.content}>
        <header className={styles.top}>
          <a href={buildMountedHref("/simulator-ui-fixtures")}>
            <IconArrowLeft size={15} /> All fixtures
          </a>
          <h1>
            <IconCards size={26} stroke={1.6} /> Animation playground
          </h1>
          {tab === "motion" || tab === "actions" || tab === "transitions" || tab === "stress" ? (
            <div className={styles.controls}>
              <label>
                Speed{" "}
                <select
                  aria-label="Playback speed"
                  value={speed}
                  onChange={(e) => {
                    const selected = speeds.find((s) => s === e.target.value);
                    if (selected) setSpeed(selected);
                  }}
                >
                  {speeds.map((s) => (
                    <option key={s} value={s}>
                      {s[0]!.toUpperCase() + s.slice(1)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={settings.reduced}
                  disabled={systemReduced}
                  onChange={(e) => setReduced(e.target.checked)}
                />{" "}
                Reduce motion{systemReduced ? " (system)" : ""}
              </label>
              {tab !== "transitions" && (
                <button
                  type="button"
                  aria-pressed={muted}
                  onClick={() => setMuted(!muted)}
                  aria-label="Mute previews"
                >
                  {muted ? <IconVolumeOff size={17} /> : <IconVolume size={17} />}
                  {muted ? "Muted" : "Sound on"}
                </button>
              )}
            </div>
          ) : tab === "sounds" ? (
            <label className={styles.controls}>
              Game links
              <select
                value={game}
                onChange={(e) => {
                  const next = ANIMATION_FIXTURE_GAMES.find((g) => g.id === e.target.value);
                  if (next) select(tab, next.id);
                }}
              >
                {ANIMATION_FIXTURE_GAMES.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </header>
        <nav className={styles.tabs} aria-label="Playground">
          {tabs.map(([id, label, count]) => (
            <a
              key={id}
              href={href(id, game)}
              aria-current={tab === id ? "page" : undefined}
              data-testid={"tab-" + id}
              onClick={(e) => {
                if (e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
                e.preventDefault();
                if (tab !== id) select(id, game);
              }}
            >
              {label}
              <span>{count}</span>
            </a>
          ))}
        </nav>
        {view &&
          (tab === "motion" ? (
            <CinematicBench {...settings} />
          ) : tab === "actions" ? (
            <ActionRecipePreview {...settings} />
          ) : tab === "transitions" ? (
            <TransitionFixtures speed={settings.reduced ? "off" : speed} />
          ) : tab === "sounds" ? (
            <SoundBench game={game} />
          ) : tab === "stress" ? (
            <MatchStressBench {...settings} />
          ) : (
            <GameFixtures game={game} onSelect={(id) => select("games", id)} />
          ))}
      </div>
    </main>
  );
}
