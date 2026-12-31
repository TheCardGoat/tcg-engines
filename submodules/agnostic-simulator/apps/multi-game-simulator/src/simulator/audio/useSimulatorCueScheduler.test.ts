// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { useSimulatorCueScheduler } from "./useSimulatorCueScheduler";

const cue = { planId: "turn", stepId: "draw", cue: "card.draw", startAtMs: 120 } as const;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("cancels both pending timers and recordings that have not finished loading", () => {
  vi.useFakeTimers();
  const play = vi.fn();
  const { result } = renderHook(() => useSimulatorCueScheduler(play));
  result.current.scheduleAnimationSteps([cue, { ...cue, stepId: "second", startAtMs: 210 }]);
  result.current.scheduleAnimationSteps([cue]);
  act(() => vi.advanceTimersByTime(120));
  expect(play).toHaveBeenCalledTimes(1);
  const permitted = play.mock.calls[0]![1];
  expect(permitted()).toBe(true);
  result.current.cancelScheduledCues();
  expect(permitted()).toBe(false);
  act(() => vi.advanceTimersByTime(90));
  expect(play).toHaveBeenCalledTimes(1);
});

it("does not replay delayed game sounds after mute or tab restoration", () => {
  vi.useFakeTimers();
  const play = vi.fn();
  const { result, rerender } = renderHook(
    (enabled: boolean) => useSimulatorCueScheduler(play, enabled),
    { initialProps: true },
  );
  result.current.scheduleAnimationSteps([cue]);
  rerender(false);
  result.current.scheduleAnimationSteps([cue]);
  rerender(true);
  act(() => vi.advanceTimersByTime(120));
  expect(play).not.toHaveBeenCalled();

  result.current.scheduleAnimationSteps([cue]);
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  document.dispatchEvent(new Event("visibilitychange"));
  hidden.mockReturnValue(false);
  act(() => vi.advanceTimersByTime(120));
  expect(play).not.toHaveBeenCalled();
  result.current.scheduleAnimationSteps([{ ...cue, planId: "next" }]);
  act(() => vi.advanceTimersByTime(120));
  expect(play).toHaveBeenCalledTimes(1);
});
