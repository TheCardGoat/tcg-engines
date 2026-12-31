// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, test, vi } from "vite-plus/test";

import { CyberpunkSimulatorProviders } from "../App";
import { deckCountReplay } from "../testing/replay-fixture";
import { ensureJsdomAnimationSupport } from "../testing/fixture-behaviors/run-cyberpunk-fixture-behavior-jsdom";
import { ReplayPage } from "./Replay.page";

// Keep the replay route and the board on one router context in jsdom.
vi.mock("react-router-dom", () => import("react-router"));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function expectDeckCounts(player: number, opponent: number) {
  expect(within(screen.getByTestId("p-deck-stack")).getByText(String(player))).toBeTruthy();
  expect(within(screen.getByTestId("opp-deck-stack")).getByText(String(opponent))).toBeTruthy();
}

test("a hosted replay shows each seat's hidden deck count on load and after seeking", async () => {
  const playback = deckCountReplay();
  const { gameId } = playback.replay;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (url) =>
    typeof url === "string" && url.endsWith(`/replays/${gameId}`)
      ? Response.json(playback)
      : new Response(null, { status: 404 }),
  );
  ensureJsdomAnimationSupport();
  render(
    <CyberpunkSimulatorProviders>
      <MemoryRouter initialEntries={[`/replay/${gameId}?step=1&ui=v1`]}>
        <Routes>
          <Route path="/replay/:gameId" element={<ReplayPage />} />
        </Routes>
      </MemoryRouter>
    </CyberpunkSimulatorProviders>,
  );

  await screen.findByTitle("Previous step");
  expectDeckCounts(34, 33);
  fireEvent.click(screen.getByTitle("Previous step"));
  expectDeckCounts(34, 34);
  fireEvent.click(screen.getByTitle("Next step"));
  expectDeckCounts(34, 33);
});
