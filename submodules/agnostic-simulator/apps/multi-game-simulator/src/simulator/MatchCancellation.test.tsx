// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { afterEach, expect, it, vi } from "vitest";
import { MatchCancellation } from "./MatchCancellation";
const gateway = vi.hoisted(() => ({
  emit: vi.fn(),
  events: new Map<string, (data: any) => void>(),
}));
vi.mock("../lib/gateway/root-socket", () => ({
  acquireRootGatewayHandle: () => ({
    emit: gateway.emit,
    on: (event: string, fn: (data: any) => void) => {
      gateway.events.set(event, fn);
      return () => gateway.events.delete(event);
    },
    release: () => {},
  }),
}));
afterEach(() => {
  cleanup();
  gateway.events.clear();
  gateway.emit.mockClear();
});
it("requests cancellation with a reason and lets the opponent reject without ending the game", async () => {
  render(
    <MantineProvider env="test">
      <MatchCancellation gameSlug="riftbound" gameId="g1" actorId="p1" tournament />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Request cancellation" }));
  expect(
    (await screen.findByRole("button", { name: "Send request" })).hasAttribute("disabled"),
  ).toBe(true);
  fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Desync" } });
  fireEvent.click(screen.getByRole("button", { name: "Send request" }));
  expect(gateway.emit).toHaveBeenCalledWith(
    "proposal_send",
    expect.objectContaining({ reason: "Desync", actionType: "cancel_match", gameId: "g1" }),
  );
  act(() =>
    gateway.events.get("proposal_received")?.({
      gameId: "g1",
      actionType: "cancel_match",
      senderPlayerId: "p2",
      reason: "Opponent reason",
      deadline: Date.now() + 60000,
    }),
  );
  expect(screen.getByText("Opponent reason")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Reject and continue" }));
  expect(gateway.emit).toHaveBeenLastCalledWith(
    "proposal_decline",
    expect.objectContaining({ gameId: "g1" }),
  );
  act(() =>
    gateway.events.get("proposal_resolved")?.({
      gameId: "g1",
      actionType: "cancel_match",
      resolution: "declined",
    }),
  );
  expect(screen.getByRole("button", { name: "Request cancellation" })).toBeTruthy();
});
