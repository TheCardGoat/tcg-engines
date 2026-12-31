// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { usePresentationAudio } from "@tcg/simulator-presentation/audio/presentation-audio";

const settings = vi.hoisted(() => ({ soundEnabled: true }));
const play = vi.hoisted(() => vi.fn());
vi.mock("@tcg/simulator-presentation/settings", () => ({
  usePresentationSettings: () => ({ ...settings }),
}));
vi.mock("@tcg/simulator-presentation/audio/sound-service", () => ({ playSimulatorSound: play }));
afterEach(() => {
  cleanup();
  settings.soundEnabled = true;
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

it("rechecks mute, visibility, action validity and unmount before a queued cue starts", () => {
  let valid = true;
  const { result, rerender, unmount } = renderHook(usePresentationAudio);
  act(() => result.current("combat.hit", () => valid));
  const guard = play.mock.calls[0]![1];
  expect(guard()).toBe(true);
  settings.soundEnabled = false;
  rerender();
  expect(guard()).toBe(false);
  settings.soundEnabled = true;
  rerender();
  valid = false;
  expect(guard()).toBe(false);
  valid = true;
  vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  expect(guard()).toBe(false);
  vi.restoreAllMocks();
  expect(guard()).toBe(true);
  unmount();
  expect(guard()).toBe(false);
});

it("does not queue an already muted cue", () => {
  settings.soundEnabled = false;
  const { result } = renderHook(usePresentationAudio);
  act(() => result.current("combat.hit"));
  expect(play).not.toHaveBeenCalled();
});
