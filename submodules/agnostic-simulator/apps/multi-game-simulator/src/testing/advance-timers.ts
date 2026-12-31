import { act } from "@testing-library/react";
import { vi } from "vitest";

/** Advance the fake clock and flush synchronous React updates. */
export function advanceTimers(milliseconds: number): void {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}
