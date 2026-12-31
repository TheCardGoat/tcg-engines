import { act, fireEvent, screen } from "@testing-library/react";
import { vi } from "vitest";

// These seeds let the human choose who plays first. Only the initial shuffle
// needs a fixed entropy sample. Other uses of crypto retain the browser API.
export function seedPractice(seed = 17) {
  vi.spyOn(crypto, "getRandomValues").mockReturnValueOnce(Uint32Array.of(seed - 1));
}

export async function settle(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

export async function prepareDuel({ sideboard = true } = {}) {
  // Advance each reveal separately so React can schedule the next timer.
  for (const ms of [400, 1400, 600, 1500]) await settle(ms);
  fireEvent.click(screen.getByRole("button", { name: "Play first" }));
  await settle(2000);
  if (sideboard) fireEvent.click(screen.getByRole("button", { name: "Confirm deck" }));
}
