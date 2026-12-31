import { MantineProvider } from "@mantine/core";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { requestInteractionPreview } from "@tcg/gateway-client";
import { EngineInteractionView } from "@tcg/protocol";
import fixture from "./fixtures/hosted-automated.json";
import { RiftboundLiveMatchPage } from "./LiveMatch.page";
import type { RiftboundTabletopProps } from "./RiftboundTabletop";
const gateway = vi.hoisted(() => ({
  listeners: new Map<string, (payload: object) => void>(),
  emit: vi.fn(),
  route: vi.fn(),
  state: { status: "connected", authenticated: true, authStatus: "ok" },
  table: vi.fn(),
}));
vi.mock("../../simulator/providers", () => ({
  useSimulatorRoute: () => gateway.route(),
  useSimulatorUserSettings: () => ({}),
}));
vi.mock("../../simulator/useMatchIntroReady", () => ({ useMatchIntroReady: () => {} }));
vi.mock("@tcg/gateway-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tcg/gateway-client")>()),
  requestInteractionPreview: vi.fn(async (_handle, _game, request) => {
    const view = EngineInteractionView.parse(fixture.interaction);
    const action = view.actions.find((item) => item.id === request.actionId)!;
    return {
      status: "ready",
      stateVersion: request.stateVersion,
      action,
      values: request.values,
      ignoredInputIds: [],
    };
  }),
}));
vi.mock("../../lib/gateway/root-socket", () => ({
  acquireRootGatewayHandle: () => ({
    on: (event: string, listener: (payload: object) => void) => {
      gateway.listeners.set(event, listener);
      return () => gateway.listeners.delete(event);
    },
    onAny: () => () => {},
    onDisconnected: () => () => {},
    subscribeState: (listener: (state: typeof gateway.state) => void) => {
      listener(gateway.state);
      return () => {};
    },
    getState: () => gateway.state,
    wouldHoldEmit: () => false,
    emit: gateway.emit,
    onLatency: () => () => {},
    onHeartbeatAck: () => () => {},
    join: vi.fn(),
    leave: vi.fn(),
    release: vi.fn(),
  }),
}));
vi.mock("./RiftboundTabletop", () => ({
  RiftboundTabletop: (props: RiftboundTabletopProps) => {
    gateway.table(props);
    return (
      <>
        {props.conflict && <p role="alert">{props.conflict}</p>}
        {props.sidebarExtra}
        {props.boardControls}
        {props.gameSettings}
        <output data-testid="viewer">{props.viewerId}</output>
      </>
    );
  },
}));
afterEach(cleanup);
beforeEach(() => {
  gateway.listeners.clear();
  gateway.emit.mockClear();
  gateway.table.mockClear();
  gateway.state.authenticated = true;
});
function bootstrap(actorId = fixture.actorId, view: unknown = fixture.view) {
  const page = {
    match: { matchId: "m1", participants: [] },
    viewer: { role: "player", actorId, permissions: { act: true } },
    capabilities: { actions: true },
    game: {
      gameId: "g1",
      view,
      interactionView: EngineInteractionView.parse(fixture.interaction),
      authority: "server",
      stateVersion: 0,
      status: "in_progress",
    },
    history: { chatMessages: [] },
    connection: {},
  };
  gateway.route.mockReturnValue({ matchPageData: page });
  return page;
}
const mount = () =>
  render(
    <MantineProvider env="test">
      <RiftboundLiveMatchPage />
    </MantineProvider>,
  );
it("selects the explicit automated profile and keeps manual mutation controls disconnected", async () => {
  bootstrap();
  mount();
  expect(screen.getByTestId("viewer").textContent).toBe(
    fixture.view.actorIdsByPlayer.p1 === fixture.actorId ? "p1" : "p2",
  );
  expect(gateway.table.mock.calls.at(-1)?.[0]).toMatchObject({
    readOnly: true,
    state: { runtimeProfile: "automated-hosted" },
  });
  expect(gateway.table.mock.calls.at(-1)?.[0].onAction).toBeUndefined();
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Keep opening hand" }).hasAttribute("disabled")).toBe(
      false,
    ),
  );
});
it("fails closed for unsupported versions and mismatched authenticated actors", () => {
  bootstrap("outsider");
  mount();
  expect(screen.getByText("Your authenticated seat does not match this game.")).toBeTruthy();
  cleanup();
  bootstrap(fixture.actorId, {
    ...fixture.view,
    executionProfile: { ...fixture.view.executionProfile, version: 999 },
  });
  mount();
  expect(screen.getByText("The automated game state could not be read.")).toBeTruthy();
  expect(gateway.table).not.toHaveBeenCalled();
});
it("does not allow writes while authentication is unavailable", () => {
  gateway.state.authenticated = false;
  bootstrap();
  mount();
  expect(screen.getByRole("button", { name: "Keep opening hand" }).hasAttribute("disabled")).toBe(
    true,
  );
  expect(gateway.emit.mock.calls.some(([event]) => event === "submit_interaction")).toBe(false);
});
it("submits a priority hold while waiting using the server request and version", async () => {
  const page = bootstrap(fixture.actorId, {
    ...fixture.view,
    game: {
      ...fixture.view.game,
      priority: "p2",
      phase: "main",
      prompt: undefined,
      priorityPreferences: { mode: "auto", holdNext: false, skipResourceOnly: true },
    },
  });
  const requestId = `${fixture.actorId}:0:priority:hold`;
  page.game.interactionView = {
    ...page.game.interactionView,
    actions: [
      {
        id: "priority:hold",
        requestId,
        intent: "custom",
        enabled: true,
        inputs: [],
        text: { key: "riftbound.decision", params: { label: "Hold next window" } },
      },
    ],
  };
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Hold next priority window" }));
  await waitFor(() =>
    expect(gateway.emit.mock.calls.some(([event]) => event === "submit_interaction")).toBe(true),
  );
  const sent = gateway.emit.mock.calls.find(([event]) => event === "submit_interaction")![1];
  expect(sent).toMatchObject({
    gameId: "g1",
    expectedVersion: 0,
    submission: {
      protocolVersion: 2,
      stateVersion: 0,
      requestId,
      actionId: "priority:hold",
      values: {},
    },
  });
  expect(sent).not.toHaveProperty("state");
  expect(
    screen.getByRole("button", { name: "Hold next priority window" }).hasAttribute("disabled"),
  ).toBe(true);
});
it("rejects a changed seat mapping and a stale server state", () => {
  bootstrap();
  mount();
  act(() =>
    gateway.listeners.get("state_update")?.({
      gameId: "g1",
      stateVersion: 1,
      state: { ...fixture.view, stateVersion: 1 },
      interactionView: { ...fixture.interaction, stateVersion: 1 },
    }),
  );
  act(() =>
    gateway.listeners.get("state_update")?.({
      gameId: "g1",
      stateVersion: 0,
      state: fixture.view,
      interactionView: fixture.interaction,
    }),
  );
  act(() =>
    gateway.listeners.get("state_update")?.({
      gameId: "g1",
      stateVersion: 2,
      state: { ...fixture.view, stateVersion: 2, actorIdsByPlayer: { p1: "other", p2: "else" } },
      interactionView: fixture.interaction,
    }),
  );
  expect(screen.getByText("The match seats changed. Reload the match.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Keep opening hand" })).toBeNull();
});
it("submits typed interaction with the authoritative version and no client state snapshot", async () => {
  bootstrap();
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Back to match controls" }));
  fireEvent.click(screen.getByRole("button", { name: "Actions" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Concede game" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Concede game" })).toBeTruthy());
  fireEvent.click(screen.getByRole("button", { name: "Concede game" }));
  await waitFor(() =>
    expect(gateway.emit.mock.calls.some(([event]) => event === "submit_interaction")).toBe(true),
  );
  const sent = gateway.emit.mock.calls.find(([event]) => event === "submit_interaction")![1];
  expect(sent).toMatchObject({
    gameId: "g1",
    expectedVersion: 0,
    submission: { stateVersion: 0, protocolVersion: 2 },
  });
  expect(sent).not.toHaveProperty("state");
  expect(sent).not.toHaveProperty("actorId");
  expect(screen.queryByRole("button", { name: "Keep opening hand" })).toBeNull();
});

it("retains validated bootstrap controls for an exact-version stateless join acknowledgement", async () => {
  bootstrap();
  mount();
  act(() =>
    gateway.listeners.get("game_joined")?.({ gameId: "g1", stateVersion: 0, role: "player" }),
  );
  expect(
    screen.queryByText("The server sent an unsupported game state. Reload the match."),
  ).toBeNull();
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Keep opening hand" }).hasAttribute("disabled")).toBe(
      false,
    ),
  );
});
it("requests full sync and clears actions for a newer stateless join", () => {
  bootstrap();
  mount();
  act(() =>
    gateway.listeners.get("game_joined")?.({ gameId: "g1", stateVersion: 1, role: "player" }),
  );
  expect(screen.queryByRole("button", { name: "Keep opening hand" })).toBeNull();
  expect(gateway.emit).toHaveBeenCalledWith("request_game_state_sync", { gameId: "g1" });
});
it("clears actor-private bootstrap state when the authenticated actor changes", () => {
  bootstrap();
  const mounted = mount();
  bootstrap(fixture.view.actorIdsByPlayer.p2);
  mounted.rerender(
    <MantineProvider env="test">
      <RiftboundLiveMatchPage />
    </MantineProvider>,
  );
  expect(screen.queryByTestId("viewer")).toBeNull();
  expect(screen.queryByRole("button", { name: "Keep opening hand" })).toBeNull();
});

it("keeps the latest native state and requests only one sync for incomplete updates", async () => {
  bootstrap();
  mount();
  act(() =>
    gateway.listeners.get("state_update")?.({
      gameId: "g1",
      stateVersion: 2,
      state: { ...fixture.view, stateVersion: 2, game: { ...fixture.view.game, turn: 2 } },
      interactionView: { ...fixture.interaction, stateVersion: 2 },
    }),
  );
  act(() =>
    gateway.listeners.get("state_sync")?.({
      gameId: "g1",
      stateVersion: 1,
      state: { ...fixture.view, stateVersion: 1 },
      interactionView: { ...fixture.interaction, stateVersion: 1 },
    }),
  );
  expect(gateway.table.mock.lastCall?.[0].state.turn.number).toBe(2);
  for (const event of ["game_joined", "state_sync"]) {
    act(() => gateway.listeners.get(event)?.({ gameId: "g1", stateVersion: 3 }));
  }
  expect(screen.queryByRole("button", { name: "Keep opening hand" })).toBeNull();
  expect(
    gateway.emit.mock.calls.filter(([event]) => event === "request_game_state_sync"),
  ).toHaveLength(1);
  act(() =>
    gateway.listeners.get("state_sync")?.({
      gameId: "g1",
      stateVersion: 3,
      state: { ...fixture.view, stateVersion: 3 },
      interactionView: { ...fixture.interaction, stateVersion: 3 },
    }),
  );
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Keep opening hand" }).hasAttribute("disabled")).toBe(
      false,
    ),
  );
});

it("shows the native game result without a league service", () => {
  bootstrap(fixture.actorId, {
    ...fixture.view,
    game: { ...fixture.view.game, winner: "p1" },
  });
  mount();
  expect(screen.getByRole("dialog")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Victory" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Back to matchmaking" })).toBeTruthy();
  expect(gateway.emit).not.toHaveBeenCalledWith("submit_interaction", expect.anything());
});
it("lets a player cancel a rejected preview and choose another action without reloading", async () => {
  bootstrap();
  vi.mocked(requestInteractionPreview).mockRejectedValueOnce(
    new Error("Choose the required number of cards for each cost"),
  );
  mount();
  await screen.findByText("Choose the required number of cards for each cost");
  fireEvent.click(screen.getByRole("button", { name: "Back to match controls" }));
  fireEvent.click(await screen.findByRole("button", { name: "Choose opening hand" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Keep opening hand" }).hasAttribute("disabled")).toBe(
      false,
    ),
  );
  expect(gateway.emit.mock.calls.some(([event]) => event === "submit_interaction")).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: /Falling Star/ }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Replace 1 card" }).hasAttribute("disabled")).toBe(
      false,
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Replace 1 card" }));
  expect(gateway.emit).toHaveBeenCalledWith(
    "submit_interaction",
    expect.objectContaining({
      submission: expect.objectContaining({
        values: { cards: ["card:19"] },
        requestId: "alice:0:native:13",
        stateVersion: 0,
      }),
    }),
  );
});
