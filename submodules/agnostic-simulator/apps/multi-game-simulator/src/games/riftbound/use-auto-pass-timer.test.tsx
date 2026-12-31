import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  PASS_TIMER_EXTENSION_SECONDS,
  PASS_TIMER_SECONDS,
  usePassTimer,
} from "./use-auto-pass-timer";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

it("fills toward the auto-pass and expires exactly once", () => {
  const expire = vi.fn();
  const { result } = renderHook(() => usePassTimer(true, "s1", expire));
  expect(result.current.active).toBe(true);
  expect(result.current.seconds).toBe(PASS_TIMER_SECONDS);
  expect(result.current.progress).toBe(0);
  act(() => {
    vi.advanceTimersByTime(5000);
  });
  expect(result.current.seconds).toBe(10);
  expect(result.current.progress).toBeCloseTo(5 / PASS_TIMER_SECONDS);
  act(() => {
    vi.advanceTimersByTime(PASS_TIMER_SECONDS * 1000);
  });
  expect(expire).toHaveBeenCalledTimes(1);
  expect(result.current.seconds).toBe(0);
  expect(result.current.progress).toBe(1);
  act(() => {
    vi.advanceTimersByTime(2000);
  });
  expect(expire).toHaveBeenCalledTimes(1);
});

it("extends once by thirty seconds and keeps counting down", () => {
  const expire = vi.fn();
  const { result } = renderHook(() => usePassTimer(true, "s1", expire));
  act(() => {
    vi.advanceTimersByTime(8000);
  });
  act(() => {
    result.current.extend();
  });
  const total = PASS_TIMER_SECONDS - 8 + PASS_TIMER_EXTENSION_SECONDS;
  expect(result.current.extended).toBe(true);
  expect(result.current.seconds).toBe(total);
  expect(result.current.progress).toBeCloseTo(
    8 / (PASS_TIMER_SECONDS + PASS_TIMER_EXTENSION_SECONDS),
  );
  act(() => {
    result.current.extend();
  });
  expect(result.current.seconds).toBe(total);
  act(() => {
    vi.advanceTimersByTime(total * 1000);
  });
  expect(expire).toHaveBeenCalledTimes(1);
});

it("re-arms from full on a new window and disarms while inactive", () => {
  const expire = vi.fn();
  const { result, rerender } = renderHook(
    ({ armed, resetKey }) => usePassTimer(armed, resetKey, expire),
    { initialProps: { armed: true, resetKey: "s1" as unknown } },
  );
  act(() => {
    vi.advanceTimersByTime(10000);
  });
  expect(result.current.seconds).toBe(5);
  rerender({ armed: true, resetKey: "s2" });
  expect(result.current.seconds).toBe(PASS_TIMER_SECONDS);
  expect(result.current.progress).toBe(0);
  rerender({ armed: false, resetKey: "s2" });
  expect(result.current.active).toBe(false);
  act(() => {
    vi.advanceTimersByTime(PASS_TIMER_SECONDS * 1000);
  });
  expect(expire).not.toHaveBeenCalled();
});
