import { MantineProvider } from "@mantine/core";
import { advanceTimers } from "../../testing/advance-timers";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createRiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import type { RiftboundTabletopProps } from "./RiftboundTabletop";
import { RiftboundLiveMatchPage } from "./LiveMatch.page";

const gateway = vi.hoisted(() => ({
  listeners: new Map<string, (payload: object) => void>(),
  anyListeners: new Set<(event: string, payload: object) => void>(),
  emit: vi.fn<(event: string, payload: { correlationId?: string }) => void>(),
  join: vi.fn(),
  leave: vi.fn(),
  connection: { status: "connected", authenticated: true, authStatus: "ok" },
  route: vi.fn(),
}));
vi.mock("../../simulator/providers", () => ({ useSimulatorRoute: () => gateway.route() }));
vi.mock("../../simulator/useMatchIntroReady", () => ({ useMatchIntroReady: () => {} }));
vi.mock("../../simulator/attention/useLiveMatchDocumentTitle", () => ({
  useLiveMatchDocumentTitle: () => {},
}));
vi.mock("../../lib/gateway/root-socket", () => ({
  acquireRootGatewayHandle: () => ({
    on: (event: string, listener: (payload: object) => void) => {
      gateway.listeners.set(event, listener);
      return () => gateway.listeners.delete(event);
    },
    emit: gateway.emit,
    onAny: (listener: (event: string, payload: object) => void) => {
      gateway.anyListeners.add(listener);
      return () => gateway.anyListeners.delete(listener);
    },
    getState: () => gateway.connection,
    subscribeState: (listener: (state: typeof gateway.connection) => void) => {
      listener(gateway.connection);
      return () => {};
    },
    onLatency: () => () => {},
    onHeartbeatAck: () => () => {},
    join: gateway.join,
    leave: gateway.leave,
    release: vi.fn(),
  }),
}));
vi.mock("./RiftboundTabletop", () => ({
  RiftboundTabletop: ({
    boardControls,
    readOnly,
    conflict,
    sidebarExtra,
    recoveryPrompt,
    replayControls,
    onRecover,
  }: RiftboundTabletopProps) => (
    <>
      <span data-testid="table-mode">{readOnly ? "read-only" : "player"}</span>
      {boardControls}
      {conflict && <p role="alert">{conflict}</p>}
      {sidebarExtra}
      {recoveryPrompt}
      {replayControls}
      <button onClick={() => onRecover?.("rewind")}>Request recovery</button>
    </>
  ),
}));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
beforeEach(() => {
  gateway.listeners.clear();
  gateway.anyListeners.clear();
  gateway.emit.mockClear();
  gateway.join.mockClear();
  gateway.leave.mockClear();
  gateway.connection.authenticated = true;
});

function bootstrap(ended = false, spectator = false, league = false) {
  const state = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: {}, owners: { p1: [], p2: [] } },
    {},
  );
  if (ended) state.terminal = { winnerId: "p2", reason: "concession", endedAt: 1 };
  gateway.route.mockReturnValue({
    matchPageData: {
      match: {
        matchId: "match-1",
        matchType: league ? "league" : "casual",
        participants: [
          { id: "p1", seat: 1, displayName: "QA A" },
          { id: "p2", seat: 2, displayName: "QA B" },
        ],
      },
      viewer: spectator
        ? {
            role: "spectator",
            spectatorId: "watcher",
            userId: "alice",
            permissions: { act: false },
          }
        : { role: "player", actorId: "p1", permissions: { act: !ended } },
      capabilities: { actions: !ended },
      game: {
        gameId: "game-1",
        view: { state },
        authority: "server",
        status: ended ? "completed" : "in_progress",
        stateVersion: 0,
        undoable: true,
      },
      history: { chatMessages: [], freeTextEnabled: false },
    },
  });
  return render(
    <MantineProvider env="test">
      <RiftboundLiveMatchPage />
    </MantineProvider>,
  );
}

it("keeps an authenticated idle table alive with the current game version and cleans up", () => {
  vi.useFakeTimers();
  const mounted = bootstrap();
  expect(gateway.join).toHaveBeenCalledTimes(1);
  advanceTimers(30_000);
  expect(gateway.emit).toHaveBeenCalledWith(
    "heartbeat",
    expect.objectContaining({ game: { gameId: "game-1", matchId: "match-1", stateVersion: 0 } }),
  );
  act(() =>
    gateway.listeners.get("state_sync")?.({
      gameId: "game-1",
      stateVersion: 7,
      state: {
        state: createRiftboundClientMatchStateV1(
          ["p1", "p2"],
          { cardInstances: {}, owners: { p1: [], p2: [] } },
          {},
        ),
      },
    }),
  );
  gateway.connection.authenticated = false;
  advanceTimers(30_000);
  expect(gateway.emit.mock.calls.filter(([event]) => event === "heartbeat")).toHaveLength(1);
  gateway.connection.authenticated = true;
  advanceTimers(30_000);
  expect(gateway.emit).toHaveBeenLastCalledWith(
    "heartbeat",
    expect.objectContaining({ game: { gameId: "game-1", matchId: "match-1", stateVersion: 7 } }),
  );
  mounted.unmount();
  advanceTimers(30_000);
  expect(gateway.emit.mock.calls.filter(([event]) => event === "heartbeat")).toHaveLength(2);
  expect(gateway.anyListeners.size).toBe(0);
  expect(gateway.leave).toHaveBeenCalledTimes(1);
});

it("does not join or heartbeat an already completed table", () => {
  vi.useFakeTimers();
  bootstrap(true);
  advanceTimers(60_000);
  expect(gateway.join).not.toHaveBeenCalled();
  expect(gateway.emit.mock.calls.filter(([event]) => event === "heartbeat")).toHaveLength(0);
});

it("stops the live heartbeat when the server ends this game", () => {
  vi.useFakeTimers();
  bootstrap();
  advanceTimers(30_000);
  act(() => {
    for (const listener of gateway.anyListeners)
      listener("game_ended", { gameId: "game-1", matchCompleted: true });
  });
  advanceTimers(60_000);
  expect(gateway.emit.mock.calls.filter(([event]) => event === "heartbeat")).toHaveLength(1);
});

it("shows a correlated generic recovery rejection and ignores another request's error", () => {
  bootstrap();
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  const request = gateway.emit.mock.calls.find(([event]) => event === "proposal_send")?.[1];
  expect(request?.correlationId).toEqual(expect.any(String));
  act(() =>
    gateway.listeners.get("error")?.({
      code: "proposal_cooldown_active",
      correlationId: "unrelated",
      message: "Other request",
    }),
  );
  expect(screen.queryByRole("alert")).toBeNull();
  act(() =>
    gateway.listeners.get("error")?.({
      code: "proposal_cooldown_active",
      correlationId: request?.correlationId,
      message: "Wait 60 seconds before requesting recovery again.",
    }),
  );
  expect(screen.getByRole("alert").textContent).toContain("Wait 60 seconds");
});

it.each([
  {
    code: "rejected_illegal",
    reason: "Card is not controlled by actor",
    message: "Card is not controlled by actor",
  },
  {
    code: "rejected_stale",
    reason: "Could not load game state",
    message: "This update was based on an older board.",
  },
])("keeps $code feedback through authoritative resynchronization", ({ code, reason, message }) => {
  bootstrap();
  const state = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: {}, owners: { p1: [], p2: [] } },
    {},
  );
  act(() =>
    gateway.listeners.get("move_rejected")?.({
      gameId: "game-1",
      reason,
      code,
    }),
  );
  expect(gateway.emit).toHaveBeenCalledWith("request_game_state_sync", {
    gameId: "game-1",
    stateVersion: 0,
  });
  act(() =>
    gateway.listeners.get("state_sync")?.({
      gameId: "game-1",
      state: { schemaVersion: 1, state },
      stateVersion: 1,
    }),
  );
  expect(screen.getByRole("alert").textContent).toContain(message);
  fireEvent.click(screen.getByRole("button", { name: "Request recovery" }));
  expect(screen.queryByRole("alert")).toBeNull();
});

it("shows the persisted terminal winner with a return path on an ended hosted game", () => {
  bootstrap(true);
  expect(screen.getByRole("dialog", { name: "Match ended" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Defeat" })).toBeTruthy();
  expect(screen.getByText("Game ended by concession.")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Back to matchmaking" }).getAttribute("href")).toBe(
    "/riftbound/matchmaking",
  );
  fireEvent.click(screen.getByRole("button", { name: "Minimize post-game summary" }));
  expect(screen.queryByRole("dialog", { name: "Match ended" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "View summary" }));
  expect(screen.getByRole("dialog", { name: "Match ended" })).toBeTruthy();
});

it("retains an authoritative proposal when an overlapping recovery request is rejected", () => {
  bootstrap();
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  act(() =>
    gateway.listeners.get("proposal_received")?.({
      gameId: "game-1",
      matchId: "match-1",
      actionType: "undo",
      senderPlayerId: "p1",
      deadline: Date.now() + 60000,
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Request recovery" }));
  const latest = gateway.emit.mock.calls.at(-1)?.[1];
  act(() =>
    gateway.listeners.get("error")?.({
      correlationId: latest?.correlationId,
      code: "proposal_proposal_pending",
      message: "Recovery already pending",
    }),
  );
  expect(screen.getByRole("button", { name: "Cancel request" })).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toContain("already pending");
});

it("offers an explicit same-match reload after bootstrap failure", () => {
  const message = "We couldn't load this match right now. Please try again in a moment.";
  gateway.route.mockReturnValue({ error: message, matchPageData: null });
  render(
    <MantineProvider>
      <RiftboundLiveMatchPage />
    </MantineProvider>,
  );
  expect(screen.getByText(message)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Retry loading match" })).toBeTruthy();
  expect(gateway.join).not.toHaveBeenCalled();
});

it("keeps the final summary available when the server announces the next game", () => {
  bootstrap(true);
  act(() =>
    gateway.listeners.get("game_ended")?.({
      gameId: "game-1",
      nextGameId: "game-2",
      matchCompleted: false,
      player1Score: 0,
      player2Score: 1,
    }),
  );
  expect(screen.getByRole("dialog")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Next game" })).toBeTruthy();
  expect(screen.getByText("Series 0–1")).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Match lost" })).toBeNull();
});

it("uses the confirmed series score when the match ends", () => {
  bootstrap(true);
  act(() =>
    gateway.listeners.get("game_ended")?.({
      gameId: "game-1",
      matchCompleted: true,
      player1Score: 1,
      player2Score: 2,
    }),
  );
  expect(screen.getByRole("heading", { name: "Match lost" })).toBeTruthy();
  expect(screen.getByText("Match score: QA A 1 · QA B 2")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Next game" })).toBeNull();
});

it("joins a spectator with read-only controls and applies live terminal updates", () => {
  bootstrap(false, true);
  expect(screen.getByTestId("table-mode").textContent).toBe("read-only");
  expect(screen.getByText("Spectating")).toBeTruthy();
  expect(gateway.join).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Undo")).toBeNull();
  const state = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: {}, owners: { p1: [], p2: [] } },
    {},
  );
  state.terminal = { winnerId: "p2", reason: "concession", endedAt: 1 };
  act(() =>
    gateway.listeners.get("state_update")?.({
      gameId: "game-1",
      state: { state },
      stateVersion: 1,
    }),
  );
  expect(screen.getByText("Game finished")).toBeTruthy();
  act(() =>
    gateway.listeners.get("game_ended")?.({
      gameId: "game-1",
      matchCompleted: false,
      nextGameId: "game-2",
    }),
  );
  const next = screen.getByRole("link", { name: "Next game" });
  expect(next.getAttribute("href")).toContain("game-2");
  act(() => gateway.listeners.get("game_ended")?.({ gameId: "game-1", matchCompleted: true }));
  expect(screen.getByText("Match finished")).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Next game" })).toBeNull();
});

it("returns from an ended competition game to its league instead of matchmaking", () => {
  window.history.replaceState(
    {},
    "",
    "/riftbound/simulator?returnTo=%2Friftbound%2Fmatchmaking%2Ftournaments%2Fleague-1",
  );
  try {
    bootstrap(true, false, true);
    const link = screen.getByRole("link", { name: "Back to league" });
    expect(link.getAttribute("href")).toBe("/riftbound/matchmaking/tournaments/league-1");
  } finally {
    window.history.replaceState({}, "", "/");
  }
});
