import { MantineProvider } from "@mantine/core";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { MatchNotes } from "./MatchNotes";

vi.mock("../../runtime/gameRuntimeApi", () => ({ matchHistoryUrl: () => "/post-game" }));

const session = vi.hoisted(() => ({ anonymous: true }));
vi.mock("../../simulator/providers/auth-context", () => ({
  useSimulatorAuth: () => ({ auth: { user: { isAnonymous: session.anonymous } } }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("skips private notes for guest games and loads them for members", async () => {
  const fetchNote = vi.fn(async () =>
    Response.json({ gameId: "g1", note: "Turn 3", canSaveNote: true }),
  );
  vi.stubGlobal("fetch", fetchNote);
  const view = () => (
    <MantineProvider>
      <MatchNotes gameId="g1" />
    </MantineProvider>
  );
  const { rerender } = render(view());
  expect(fetchNote).not.toHaveBeenCalled();
  session.anonymous = false;
  rerender(view());
  expect(await screen.findByDisplayValue("Turn 3")).toBeTruthy();
  expect(fetchNote).toHaveBeenCalledTimes(1);
});
