import { MantineProvider } from "@mantine/core";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CompetitionAnnouncements } from "./CompetitionAnnouncements";
const socket = vi.hoisted(() => ({ listeners: new Map<string, () => void>(), release: vi.fn() }));
vi.mock("../../lib/gateway/root-socket", () => ({
  acquireRootGatewayHandle: () => ({
    on: (event: string, cb: () => void) => {
      socket.listeners.set(event, cb);
      return () => socket.listeners.delete(event);
    },
    onAuthenticated: (cb: () => void) => {
      socket.listeners.set("authenticated", cb);
      return () => socket.listeners.delete("authenticated");
    },
    release: socket.release,
  }),
}));
vi.mock("../../runtime/gameRuntimeApi", () => ({
  apiUrl: (_game: string, path: string) => `/v1${path}`,
}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  socket.listeners.clear();
});
it("receives a next-round event while spectating, links to the tournament, and dismisses it", async () => {
  let notices: unknown[] = [];
  const fetcher = vi.fn(async () => Response.json({ data: notices }));
  vi.stubGlobal("fetch", fetcher);
  render(
    <MantineProvider env="test">
      <CompetitionAnnouncements gameSlug="riftbound" userId="alice" />
    </MantineProvider>,
  );
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  await act(async () => {});
  notices = [
    {
      id: "notice-1",
      name: "Weekly cup",
      kind: "round_ready",
      round: 2,
      href: "/riftbound/matchmaking/tournaments/evt_1",
    },
  ];
  await act(async () => socket.listeners.get("tournament_update")?.());
  expect(await screen.findByText("Your next round is ready. Round 2")).toBeTruthy();
  expect(screen.getByRole("link", { name: "View tournament" }).getAttribute("href")).toContain(
    "/riftbound/matchmaking/tournaments/evt_1",
  );
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Dismiss" })));
  expect(screen.queryByText("Weekly cup")).toBeNull();
  expect(fetcher).toHaveBeenLastCalledWith(
    "/v1/competitions/notifications/notice-1/read",
    expect.objectContaining({ method: "POST", credentials: "include" }),
  );
});
it("rejects an external inbox link and recovers on authentication", async () => {
  let href = "https://untrusted.test";
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({ data: [{ id: "n", name: "Cup", kind: "round_ready", round: 2, href }] }),
    ),
  );
  render(
    <MantineProvider env="test">
      <CompetitionAnnouncements gameSlug="riftbound" userId="alice" />
    </MantineProvider>,
  );
  await act(async () => {});
  expect(screen.queryByRole("link")).toBeNull();
  href = "/riftbound/matchmaking/tournaments/evt_2";
  await act(async () => socket.listeners.get("authenticated")?.());
  expect(await screen.findByRole("link", { name: "View tournament" })).toBeTruthy();
});

it.each([
  [
    "deadline_reached",
    "The round deadline has passed. Unresolved tables need organizer review. Round 1",
  ],
  ["schedule_changed", "The league calendar was updated. Check the new deadline. Round 1"],
])("renders the weekly %s inbox notice", async (kind, message) => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        data: [
          {
            id: "weekly",
            name: "Weekly league",
            kind,
            round: 1,
            href: "/riftbound/matchmaking/tournaments/evt_weekly",
          },
        ],
      }),
    ),
  );
  render(
    <MantineProvider env="test">
      <CompetitionAnnouncements gameSlug="riftbound" userId="alice" />
    </MantineProvider>,
  );
  expect(await screen.findByText(message)).toBeTruthy();
  expect(screen.getByRole("link", { name: "View tournament" }).getAttribute("href")).toContain(
    "evt_weekly",
  );
});
