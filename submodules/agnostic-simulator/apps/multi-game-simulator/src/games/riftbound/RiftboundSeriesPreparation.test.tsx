import { MantineProvider } from "@mantine/core";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { MatchAction, MatchState } from "@tcg/riftbound-engine";
import { RiftboundSeriesPreparation } from "./RiftboundSeriesPreparation";
import {
  createBotSeries,
  chooseBotSeriesPreparation,
  advanceBotSeries,
  prepareBotSeries,
  recordBotSeriesGame,
} from "./bot-series";
import { advanceRecordedAutomatedMatch } from "./bot-match";
import { RIFTBOUND_DEMO_DECK } from "./practice";

// Exercise native match choices independently of the WebGL renderer.
vi.mock("@tcg/simulator-presentation/canvas", () => ({ SimulatorEffectCanvas: () => null }));
const playCue = vi.hoisted(() => vi.fn());
vi.mock("../../simulator/audio", () => ({ useSimulatorAudio: () => ({ playCue }) }));
beforeEach(() => {
  vi.useFakeTimers();
  playCue.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
async function tick(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}
function prepared(seed: number) {
  return chooseBotSeriesPreparation(
    createBotSeries(seed, [RIFTBOUND_DEMO_DECK, RIFTBOUND_DEMO_DECK]),
    {
      type: "selectBattlefield",
      cardId: RIFTBOUND_DEMO_DECK.battlefields[0]!,
    },
  );
}
function show(initial: MatchState) {
  let series = initial;
  const onPrepare = vi.fn((action: MatchAction) => {
    series = chooseBotSeriesPreparation(series, action);
    ui.rerender(view());
  });
  const view = () => (
    <MantineProvider env="test">
      <RiftboundSeriesPreparation series={series} onPrepare={onPrepare} error={null} />
    </MantineProvider>
  );
  const ui = render(view());
  return { onPrepare, state: () => series };
}

it.each([
  { seed: 17, winner: "p1", label: "You" },
  { seed: 10000, winner: "p2", label: "Bot" },
])(
  "reveals the native $label coin winner before enabling the first-game decision",
  async ({ seed, winner, label }) => {
    const initial = prepared(seed);
    expect(initial.chooser).toBe(winner);
    const f = show(initial);
    expect(screen.getByText("Flipping the coin…")).toBeTruthy();
    expect(playCue).toHaveBeenCalledExactlyOnceWith("random.coin");
    expect(screen.queryByRole("button", { name: "Play first" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Begin opening" })).toBeNull();
    await tick(1499);
    expect(f.onPrepare).not.toHaveBeenCalled();
    expect(screen.queryByText(`${label} won the toss`)).toBeNull();
    await tick(1);
    expect(screen.getByText(`${label} won the toss`)).toBeTruthy();
    expect(playCue).toHaveBeenCalledTimes(2);
    expect(f.state()).toBe(initial);
    if (winner === "p1") {
      fireEvent.click(screen.getByRole("button", { name: "Play second" }));
      expect(screen.getByText("Bot plays first")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Begin opening" }));
      expect(f.state().game?.firstPlayer).toBe("p2");
    } else {
      expect(screen.queryByRole("button", { name: "Play first" })).toBeNull();
      expect(screen.getByText("Bot plays first")).toBeTruthy();
    }
  },
);

it("does not toss again in game two and keeps the previous loser's native choice", async () => {
  let series = prepared(17);
  series = chooseBotSeriesPreparation(series, { type: "chooseFirstPlayer", player: "p1" });
  series = chooseBotSeriesPreparation(series, { type: "confirmPreparation" });
  const before = recordBotSeriesGame(series);
  const after = advanceRecordedAutomatedMatch(before, "human", { type: "concede" }, 0);
  series = prepareBotSeries(advanceBotSeries(series, before, after));
  series = chooseBotSeriesPreparation(series, { type: "confirmPreparation" });
  series = chooseBotSeriesPreparation(series, {
    type: "selectBattlefield",
    cardId: RIFTBOUND_DEMO_DECK.battlefields[1]!,
  });
  const f = show(series);
  expect(screen.queryByText("Flipping the coin…")).toBeNull();
  expect(playCue).not.toHaveBeenCalled();
  expect(screen.getByText("You choose who plays first")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Play first" }));
  fireEvent.click(screen.getByRole("button", { name: "Begin opening" }));
  expect(f.state().game?.firstPlayer).toBe("p1");
});

it("pauses the toss while hidden without changing its result", async () => {
  const f = show(prepared(17));
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await tick(3000);
  expect(screen.getByText("Flipping the coin…")).toBeTruthy();
  hidden.mockReturnValue(false);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await tick(1500);
  expect(screen.getByText("You won the toss")).toBeTruthy();
  expect(f.onPrepare).not.toHaveBeenCalled();
});

it("shows the same native result immediately with reduced motion", async () => {
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
    matches: query.includes("prefers-reduced-motion"),
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: () => true,
  }));
  show(prepared(17));
  await tick(0);
  expect(screen.getByText("You won the toss")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Play first" })).toBeTruthy();
});

it("previews the chosen battlefield on keyboard focus without changing the turn choice", async () => {
  const f = show(prepared(17));
  const name = screen.getByRole("button", { name: "Preview your battlefield: Trifarian War Camp" });
  fireEvent.focus(name);
  await tick(0);
  expect(name.getAttribute("aria-expanded")).toBe("true");
  const preview = document.querySelector(".tcg-card-reference__lift");
  expect(preview?.querySelector(".riftbound-card-text")?.textContent).toContain(
    "Trifarian War Camp",
  );
  expect(preview?.querySelector('img[alt="Trifarian War Camp"]')).toBeTruthy();
  expect(f.onPrepare).not.toHaveBeenCalled();
  fireEvent.keyDown(name, { key: "Escape" });
  expect(name.getAttribute("aria-expanded")).toBe("false");
});
