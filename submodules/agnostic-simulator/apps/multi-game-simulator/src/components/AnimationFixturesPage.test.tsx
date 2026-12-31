// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vite-plus/test";
import AnimationFixturesPage from "./AnimationFixturesPage";
import {
  ANIMATION_FIXTURE_GAMES,
  ANIMATION_STEP_INVENTORY,
  GAME_PLAYGROUND_LINKS,
} from "./animation-fixtures/inventory";
import { SOUND_CUES } from "./animation-fixtures/sound-audition";

vi.mock("@tcg/simulator-presentation/audio/sound-service", () => ({
  disposeSimulatorSoundService: vi.fn(),
  getSimulatorSoundState: () => ({ pack: "original", volume: 50, initialized: false }),
  restoreSimulatorSoundState: vi.fn(),
  setSimulatorSoundVolume: vi.fn(),
  initSimulatorSoundService: vi.fn(async () => undefined),
  playSimulatorSound: vi.fn(),
  setSimulatorSoundPack: vi.fn(async () => undefined),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  window.localStorage.clear();
});

function open(search: string) {
  window.history.replaceState({}, "", "/animation-fixtures" + search);
  const onNavigate = vi.fn();
  const { container } = render(<AnimationFixturesPage onNavigate={onNavigate} />);
  return { container, onNavigate };
}

test("legacy game URLs open all shared steps and link to the selected game's sound examples", () => {
  const { container, onNavigate } = open("?game=flesh-and-blood");
  expect(screen.getByTestId("animation-game-flesh-and-blood").getAttribute("aria-pressed")).toBe(
    "true",
  );
  expect(container.querySelectorAll("[data-animation-step]")).toHaveLength(11);
  fireEvent.click(screen.getByTestId("tab-sounds"));
  expect(onNavigate).toHaveBeenLastCalledWith(
    "/animation-fixtures?tab=sounds&game=flesh-and-blood",
  );
  expect(container.querySelectorAll("[data-audio-cue]")).toHaveLength(SOUND_CUES.length);
  expect(screen.getByTestId("open-audio-card.draw").getAttribute("href")).toContain(
    "/flesh-and-blood/simulator/tests/dual-target-open",
  );
  expect(screen.getByTestId("play-audio-attention.reminder")).toBeTruthy();
});

test("each simulator exposes its own lab links and all applicable shared step routes", () => {
  const { container } = open("?tab=games");
  for (const game of ANIMATION_FIXTURE_GAMES) {
    fireEvent.click(screen.getByTestId("animation-game-" + game.id));
    const links = [...container.querySelectorAll("a[target=_blank]")].map((link) =>
      link.getAttribute("href"),
    );
    for (const lab of GAME_PLAYGROUND_LINKS.filter((link) => link.game === game.id))
      expect(links).toContain(lab.path);
    for (const item of ANIMATION_STEP_INVENTORY) {
      const route = item.games[game.id].route;
      expect(screen.queryByTestId("open-" + item.stepType)?.getAttribute("href") ?? null).toEqual(
        route,
      );
    }
  }
});

test("defaults to motion, respects a saved mute and does not change player settings", () => {
  window.localStorage.setItem("matchmaking.player.soundVolume", "0");
  open("?tab=unknown&game=invalid");
  expect(screen.getByTestId("motion-play")).toBeTruthy();
  const mute = screen.getByLabelText("Mute previews");
  expect(mute.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(mute);
  fireEvent.change(screen.getByLabelText("Playback speed"), { target: { value: "slow" } });
  fireEvent.click(screen.getByTestId("tab-actions"));
  expect(screen.getByLabelText("Playback speed")).toMatchObject({ value: "slow" });
  expect(window.localStorage.getItem("matchmaking.player.soundVolume")).toBe("0");
  expect(window.localStorage.getItem("matchmaking.player.animationSpeed")).toBeNull();
});

test("the selected view follows the committed router location during fast navigation", () => {
  const onNavigate = vi.fn();
  const view = render(<AnimationFixturesPage onNavigate={onNavigate} search="?game=riftbound" />);
  fireEvent.click(screen.getByTestId("tab-sounds"));
  expect(onNavigate).toHaveBeenLastCalledWith("/animation-fixtures?tab=sounds&game=riftbound");
  expect(screen.queryByTestId("sound-bench")).toBeNull();
  view.rerender(
    <AnimationFixturesPage onNavigate={onNavigate} search="?tab=sounds&game=riftbound" />,
  );
  expect(screen.getByLabelText("Game links")).toMatchObject({ value: "riftbound" });
  view.rerender(<AnimationFixturesPage onNavigate={onNavigate} search="?game=riftbound" />);
  expect(screen.getByTestId("animation-game-riftbound").getAttribute("aria-pressed")).toBe("true");
});
