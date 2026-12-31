// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { SimulatorAudioCueIdSchema } from "@tcg/protocol/animations";
import { simulatorAudioDebug } from "@tcg/simulator-presentation/audio/debug";
import {
  auditionSimulatorSound,
  restoreSimulatorSoundState,
  setSimulatorSoundPack,
  setSimulatorSoundVolume,
} from "@tcg/simulator-presentation/audio/sound-service";
import { SIMULATOR_SOUND_PACKS } from "@tcg/simulator-presentation/audio/sound-packs";
import { SoundBench } from "./SoundBench";
import { auditionSample, sampleCount, SOUND_CUES } from "./sound-audition";

vi.mock("@tcg/simulator-presentation/audio/sound-service", () => ({
  auditionSimulatorSound: vi.fn(),
  disposeSimulatorSoundService: vi.fn(),
  getSimulatorSoundState: () => ({ pack: "signal", volume: 42, initialized: true }),
  initSimulatorSoundService: vi.fn(async () => undefined),
  restoreSimulatorSoundState: vi.fn(),
  setSimulatorSoundPack: vi.fn(async () => undefined),
  setSimulatorSoundVolume: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
  vi.mocked(auditionSimulatorSound).mockReset();
  window.localStorage.clear();
});

it("lists every protocol cue, the attention reminder, all sound packs and matching fixture links", () => {
  const { container, rerender } = render(<SoundBench game="flesh-and-blood" />);
  expect(
    [...container.querySelectorAll("[data-audio-cue]")].map((node) =>
      node.getAttribute("data-audio-cue"),
    ),
  ).toEqual([...SimulatorAudioCueIdSchema.options, "attention.reminder"]);
  for (const { id } of SIMULATOR_SOUND_PACKS)
    expect(screen.getByTestId(`sound-pack-${id}`)).toBeTruthy();
  expect(screen.getByTestId("open-audio-card.draw").getAttribute("href")).toContain(
    "dual-target-open",
  );
  fireEvent.change(screen.getByTestId("sound-search"), { target: { value: "On-hit draw" } });
  expect(container.querySelectorAll("[data-audio-cue]")).toHaveLength(1);
  rerender(<SoundBench game="cyberpunk" />);
  fireEvent.change(screen.getByTestId("sound-search"), { target: { value: "" } });
  expect(screen.getByTestId("open-audio-card.draw").getAttribute("href")).toContain(
    "unitFieldOperatorRetail",
  );
  expect(screen.getByTestId("play-audio-attention.reminder")).toBeTruthy();
});

it("keeps a saved mute, restores live volume and pack and never writes preferences", () => {
  window.localStorage.setItem("matchmaking.player.soundVolume", "0");
  const { unmount } = render(<SoundBench game="gundam" />);
  expect(setSimulatorSoundVolume).toHaveBeenLastCalledWith(0);
  fireEvent.change(screen.getByTestId("sound-volume"), { target: { value: "55" } });
  fireEvent.click(screen.getByTestId("sound-pack-tabletop"));
  expect(setSimulatorSoundVolume).toHaveBeenLastCalledWith(55);
  expect(setSimulatorSoundPack).toHaveBeenLastCalledWith("tabletop");
  unmount();
  expect(restoreSimulatorSoundState).toHaveBeenCalledWith({
    pack: "signal",
    volume: 42,
    initialized: true,
  });
  expect(window.localStorage.getItem("matchmaking.player.soundVolume")).toBe("0");
  expect(window.localStorage.getItem("matchmaking.player.soundPack")).toBeNull();
});

it("ignores requests and mismatched callbacks and stops a delayed voice on timeout", async () => {
  vi.useFakeTimers();
  const report = vi.fn();
  const result = auditionSample("combat.hit", new AbortController().signal, report);
  const [cue, { requestId, signal }] = vi.mocked(auditionSimulatorSound).mock.calls[0]!;
  simulatorAudioDebug("played", { cue, requestId });
  simulatorAudioDebug("started", { cue, requestId: requestId - 1 });
  simulatorAudioDebug("started", { cue: "combat.block", requestId });
  await vi.advanceTimersByTimeAsync(5000);
  expect(report).not.toHaveBeenCalled();
  expect(signal.aborted).toBe(true);
  await expect(result).resolves.toMatchObject({ status: "timeout" });
});

it("checks each variant on a full run, flags substitutions, failures and suppression, then retries just those cues", async () => {
  const first = new Set(["card.draw", "effect.trigger", "game.win"]);
  vi.mocked(auditionSimulatorSound).mockImplementation((cue, { requestId }) => {
    const issue = first.delete(cue);
    const payload = {
      cue,
      requestId,
      assetUrl: `/test/${requestId}.ogg`,
      fallback: issue && cue === "card.draw",
    };
    if (issue && cue === "effect.trigger") simulatorAudioDebug("unavailable", payload);
    else if (issue && cue === "game.win") simulatorAudioDebug("suppressed", payload);
    else {
      simulatorAudioDebug("started", payload);
      simulatorAudioDebug("ended", payload);
    }
  });
  render(<SoundBench game="riftbound" />);
  fireEvent.click(screen.getByTestId("sound-pack-kenney-casino"));
  fireEvent.click(screen.getByTestId("sound-run-all"));
  const summary = screen.getByTestId("sound-summary");
  await waitFor(() => expect(summary.textContent).toContain("35 / 35"));
  expect(auditionSimulatorSound).toHaveBeenCalledTimes(
    SOUND_CUES.reduce((n, id) => n + sampleCount("kenney-casino", id), 0),
  );
  expect(
    vi.mocked(auditionSimulatorSound).mock.calls.filter(([cue]) => cue === "card.move"),
  ).toHaveLength(3);
  expect(screen.getByTestId("sound-result-card.draw").dataset.status).toBe("fallback");
  expect(screen.getByTestId("sound-result-effect.trigger").dataset.status).toBe("error");
  expect(screen.getByTestId("sound-result-game.win").dataset.status).toBe("suppressed");
  vi.mocked(auditionSimulatorSound).mockClear();
  fireEvent.click(screen.getByTestId("sound-retry"));
  await waitFor(() => expect(summary.textContent).toContain("35 started"));
  expect(vi.mocked(auditionSimulatorSound).mock.calls.map(([cue]) => cue)).toEqual([
    "card.draw",
    "effect.trigger",
    "game.win",
  ]);
});

it("stops a run, discards late callbacks and cancels previews on pack change or unmount", async () => {
  const { unmount } = render(<SoundBench game="one-piece" />);
  fireEvent.click(screen.getByTestId("sound-run-all"));
  const [cue, { requestId, signal }] = vi.mocked(auditionSimulatorSound).mock.calls[0]!;
  fireEvent.click(screen.getByTestId("sound-stop"));
  expect(signal.aborted).toBe(true);
  await act(async () => simulatorAudioDebug("started", { cue, requestId }));
  expect(screen.getByTestId("sound-result-card.draw").dataset.status).toBe("pending");
  expect(auditionSimulatorSound).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByTestId("play-audio-card.draw"));
  fireEvent.click(screen.getByTestId("sound-pack-signal"));
  expect(vi.mocked(auditionSimulatorSound).mock.calls.at(-1)?.[1].signal.aborted).toBe(true);
  fireEvent.click(screen.getByTestId("play-audio-attention.reminder"));
  unmount();
  expect(vi.mocked(auditionSimulatorSound).mock.calls.at(-1)?.[1].signal.aborted).toBe(true);
});

it("reports a stalled end callback instead of passing an incomplete audition", async () => {
  vi.useFakeTimers();
  const report = vi.fn();
  const completed = auditionSample("combat.hit", new AbortController().signal, report);
  const [cue, { requestId, signal }] = vi.mocked(auditionSimulatorSound).mock.calls[0]!;
  simulatorAudioDebug("started", { cue, requestId });
  expect(report).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(8000);
  expect(signal.aborted).toBe(true);
  await expect(completed).resolves.toMatchObject({ status: "timeout" });
});
