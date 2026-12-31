import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import type { LorcanaProjectedBoardView } from "@tcg/lorcana-engine";
import { composeDropEligibility, type DropEligibility } from "@tcg/protocol";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { MatchClocks, type OpponentRecovery, type SeatPresence } from "./MatchTools";
import type { LorcanaTableView } from "./board-projection";

type Timer = LorcanaProjectedBoardView["timerView"];
type Clock = NonNullable<Timer["players"]>[string];

const NOW = 1_700_000_000_000;
const serverOffset = NOW - Date.now();
const idle: Clock = {
  reserveMsRemaining: 60_000,
  graceMs: 0,
  isRunning: false,
  timeoutCount: 0,
  isInNegativeTime: false,
};
// The opponent holds priority and has spent 15s of a 10s decision cap.
const stalled: Clock = {
  ...idle,
  isRunning: true,
  startedAtMs: NOW - 15_000,
  activePlayerAccumulatedMs: 0,
  maxDecisionTimeMs: 10_000,
};
const table: LorcanaTableView = {
  table: {
    status: { activeSeatId: "p2", turn: 3, phase: "", stateVersion: 1 },
    seats: [
      { id: "p1", label: "You", role: "human", perspective: "bottom", counters: [] },
      { id: "p2", label: "Rival", role: "human", perspective: "top", counters: [] },
    ],
    zones: [],
  },
  entities: [],
};
const droppable: DropEligibility = composeDropEligibility({
  nowMs: NOW,
  timeout: {
    allowed: true,
    reason: "timeout_allowed",
    remainingMs: 0,
    facts: { source: "adapter", isActive: true, timeoutCount: 0 },
  },
  disconnect: { connected: true },
});

function recovery(overrides: Partial<OpponentRecovery> = {}): OpponentRecovery {
  return {
    actor: "p1",
    disabled: false,
    eligibility: null,
    onSkip: vi.fn(),
    onDrop: vi.fn(),
    ...overrides,
  };
}
/** The clocks are plain Mantine, so the theme is the only provider they need. */
function show(timer: Timer, actions?: OpponentRecovery, presence?: readonly SeatPresence[]) {
  return render(
    <MantineProvider>
      <MatchClocks
        serverOffset={serverOffset}
        timer={timer}
        table={table}
        recovery={actions}
        presence={presence}
      />
    </MantineProvider>,
  );
}
const opponentStalled: Timer = { serverTimestamp: NOW, players: { p1: idle, p2: stalled } };
const clockless: Timer = { serverTimestamp: NOW };

afterEach(cleanup);

it("offers skipping a stalling opponent and sends only the skip", () => {
  const actions = recovery();
  show(opponentStalled, actions);
  fireEvent.click(screen.getByRole("button", { name: "Skip opponent’s turn" }));
  expect(actions.onSkip).toHaveBeenCalledOnce();
  expect(actions.onDrop).not.toHaveBeenCalled();
  expect(screen.queryByTestId("drop-opponent")).toBeNull();
});

it("offers no recovery while the opponent is within the decision limit", () => {
  show({ serverTimestamp: NOW, players: { p1: idle, p2: idle } }, recovery());
  expect(screen.getByRole("timer", { name: /^Rival:/ })).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});

it("does not offer a skip for the viewer's own stalled clock", () => {
  show({ serverTimestamp: NOW, players: { p1: stalled, p2: idle } }, recovery());
  expect(screen.queryByRole("button")).toBeNull();
});

it("keeps recovery unavailable while the page cannot send", () => {
  const actions = recovery({ disabled: true, eligibility: droppable });
  show(opponentStalled, actions);
  fireEvent.click(screen.getByTestId("drop-opponent"));
  expect(screen.queryByRole("button", { name: "Skip opponent’s turn" })).toBeNull();
  expect(actions.onDrop).not.toHaveBeenCalled();
});

it("drops from server eligibility, also when the game has no clock", () => {
  const actions = recovery({ eligibility: droppable });
  const { unmount } = show(clockless, actions);
  expect(screen.queryByRole("timer")).toBeNull();
  fireEvent.click(screen.getByTestId("drop-opponent"));
  expect(actions.onDrop).toHaveBeenCalledOnce();
  expect(actions.onSkip).not.toHaveBeenCalled();
  unmount();
  show(clockless, recovery());
  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});

it("leaves spectator clocks without recovery controls", () => {
  const { unmount } = show(opponentStalled);
  expect(screen.getByRole("timer", { name: /^Rival:/ })).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
  unmount();
  show(clockless);
  expect(screen.queryByRole("timer")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});

it("shows an opponent's away or lost connection next to their clock", () => {
  for (const [seat, label] of [
    [{ playerId: "p2", connection: "connected", away: true }, "Away"],
    [{ playerId: "p2", connection: "reconnecting", away: false }, "Reconnecting"],
    [{ playerId: "p2", connection: "disconnected", away: null }, "Disconnected"],
  ] as const) {
    const { unmount } = show(opponentStalled, undefined, [seat]);
    expect(screen.getByRole("status").textContent).toBe(label);
    expect(screen.getByRole("timer", { name: /^Rival:/ })).toBeTruthy();
    unmount();
  }
});

it("names an away seat when the match has no clock", () => {
  show(clockless, undefined, [{ playerId: "p2", connection: "disconnected", away: null }]);
  const status = screen.getByRole("status");
  expect(status.textContent).toBe("Disconnected");
  expect(status.parentElement?.textContent).toBe("RivalDisconnected");
  expect(screen.queryByRole("timer")).toBeNull();
});

it("shows no seat status while everyone is connected and present", () => {
  show(opponentStalled, undefined, [
    { playerId: "p1", connection: "connected", away: false },
    { playerId: "p2", connection: "connected", away: null },
  ]);
  expect(screen.getByRole("timer", { name: /^Rival:/ })).toBeTruthy();
  expect(screen.queryByRole("status")).toBeNull();
});
