import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { afterEach, expect, it, vi } from "vitest";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import {
  RiftboundPostGameSummary,
  type RiftboundPostGameSummaryProps,
} from "./RiftboundPostGameSummary";

afterEach(cleanup);
const state: RiftboundClientMatchStateV1 = {
  schemaVersion: 1,
  players: ["p1", "p2"],
  cards: {},
  cardDefinitions: {},
  zoneOrder: { "p1:hand": ["secret-card"], "p2:deck": ["hidden-card", "other-hidden-card"] },
  scores: { p1: 8, p2: 6 },
  targetScore: 8,
  statements: [],
  activity: [],
  turn: { number: 12, actorId: "p1", startedAt: null },
  terminal: { winnerId: "p1", reason: "concession", endedAt: 1 },
};
function view(props: Partial<RiftboundPostGameSummaryProps> = {}) {
  return (
    <MantineProvider>
      <RiftboundPostGameSummary
        state={state}
        viewerId="p1"
        names={{ p1: "Alice", p2: "Bob" }}
        {...props}
      />
    </MantineProvider>
  );
}
it("shows the public result without private card identifiers", () => {
  render(
    view({
      state: { ...state, terminal: { winnerId: "p1", reason: "Game over", endedAt: 1 } },
      endReason: "concession",
    }),
  );
  expect(screen.getByRole("heading", { name: "Victory" })).toBeTruthy();
  expect(screen.getByText("Game ended by concession.")).toBeTruthy();
  expect(screen.getByText("Target: 8 points")).toBeTruthy();
  expect(screen.getByText("Turn 12")).toBeTruthy();
  expect(screen.getByRole("table").textContent).toContain("Alice8");
  expect(screen.getByRole("table").textContent).toContain("Bob6");
  expect(screen.queryByText("secret-card")).toBeNull();
  expect(screen.queryByText("hidden-card")).toBeNull();
});
it("waits for final presentation, closes with Escape, and reopens", () => {
  const rendered = render(view({ ready: false }));
  expect(screen.queryByRole("dialog")).toBeNull();
  rendered.rerender(view());
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "View summary" }));
  expect(screen.getByRole("dialog")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Inspect board" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("uses neutral winner copy for spectators and draw copy for a draw", () => {
  const rendered = render(view({ viewerId: null }));
  expect(screen.getByRole("heading", { name: "Alice won" })).toBeTruthy();
  expect(screen.queryByText("Defeat")).toBeNull();
  rendered.rerender(view({ state: { ...state, terminal: { reason: "draw", endedAt: 1 } } }));
  expect(screen.getByRole("heading", { name: "Draw" })).toBeTruthy();
});
it("separates a finished match from the last game and preserves continuation actions", () => {
  const next = vi.fn();
  const rendered = render(view({ actions: <button onClick={next}>Prepare next game</button> }));
  fireEvent.click(screen.getByRole("button", { name: "Prepare next game" }));
  expect(next).toHaveBeenCalledOnce();
  rendered.rerender(view({ matchResult: { winnerId: "p2", scores: { p1: 1, p2: 2 } } }));
  expect(screen.getByRole("heading", { name: "Match lost" })).toBeTruthy();
  expect(screen.getByText("Match score: Alice 1 · Bob 2")).toBeTruthy();
});
it("shows unknown points as unknown and preserves competition confirmation", () => {
  render(
    view({ state: { ...state, scores: undefined }, status: "Waiting for result confirmation." }),
  );
  expect(screen.getByRole("status").textContent).toBe("Waiting for result confirmation.");
  expect(screen.getByRole("table").textContent).toContain("Alice—");
});

it("uses a team victory for a seated teammate in four-player practice", () => {
  render(
    view({
      viewerId: "p3",
      state: {
        ...state,
        players: ["p1", "p2", "p3", "p4"],
        teams: { p1: "Dawn", p3: "Dawn", p2: "Dusk", p4: "Dusk" },
      },
    }),
  );
  expect(screen.getByRole("heading", { name: "Victory" })).toBeTruthy();
  expect(screen.getByRole("table").textContent).toContain("p3");
});
