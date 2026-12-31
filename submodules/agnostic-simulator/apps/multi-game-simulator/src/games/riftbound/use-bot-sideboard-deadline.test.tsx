// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { applyMatchAction, availableMatchBattlefields } from "@tcg/riftbound-engine";
import {
  createBotSeries,
  chooseBotSeriesPreparation,
  finishExpiredBotSideboarding,
} from "./bot-series";
import { RIFTBOUND_DEMO_DECK } from "./practice";
import { BOT_SIDEBOARD_DURATION_MS, useBotSideboardDeadline } from "./use-bot-sideboard-deadline";
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
function sideboard() {
  let state = createBotSeries(17, [RIFTBOUND_DEMO_DECK, RIFTBOUND_DEMO_DECK]);
  if (state.phase === "sideboarding")
    state = chooseBotSeriesPreparation(state, { type: "confirmPreparation" });
  state = chooseBotSeriesPreparation(state, {
    type: "selectBattlefield",
    cardId: availableMatchBattlefields(state, "p1")[0]!,
  });
  if (!state.firstPlayer)
    state = chooseBotSeriesPreparation(state, { type: "chooseFirstPlayer", player: "p1" });
  state = chooseBotSeriesPreparation(state, { type: "confirmPreparation" });
  const result = applyMatchAction(state, "p1", { type: "gameAction", action: { type: "concede" } });
  if (!result.ok) throw new Error(result.error);
  return result.state;
}
it("keeps one deadline across edits and starts the next game once with its base deck", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(1000);
  const base = sideboard();
  const expire = vi.fn(finishExpiredBotSideboarding);
  const { result, rerender } = renderHook(
    ({ series }) => useBotSideboardDeadline(series, true, expire),
    { initialProps: { series: base } },
  );
  expect(result.current).toBe(1000 + BOT_SIDEBOARD_DURATION_MS);
  await act(() => vi.advanceTimersByTime(30_000));
  expect(expire).not.toHaveBeenCalled();
  const edited = structuredClone(base);
  edited.decks.p1.main = edited.decks.p1.main.slice(1);
  rerender({ series: edited });
  expect(result.current).toBe(1000 + BOT_SIDEBOARD_DURATION_MS);
  await act(() => vi.advanceTimersByTime(30_000));
  expect(expire).toHaveBeenCalledTimes(1);
  expect(expire.mock.calls[0]![0].decks).toEqual(base.decks);
  expect(expire.mock.results[0]!.value).toMatchObject({ phase: "playing", decks: base.decks });
  await act(() => window.dispatchEvent(new Event("focus")));
  expect(expire).toHaveBeenCalledTimes(1);
});
it("cancels expiry when preparation is confirmed or left", async () => {
  vi.useFakeTimers();
  const expire = vi.fn();
  const base = sideboard();
  const { rerender } = renderHook(
    ({ preparing }) => useBotSideboardDeadline(base, preparing, expire),
    { initialProps: { preparing: true } },
  );
  rerender({ preparing: false });
  await act(() => vi.advanceTimersByTime(BOT_SIDEBOARD_DURATION_MS));
  expect(expire).not.toHaveBeenCalled();
});

it("catches up after a suspended tab resumes past the deadline", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(1000);
  const expire = vi.fn();
  const base = sideboard();
  renderHook(() => useBotSideboardDeadline(base, true, expire));
  vi.setSystemTime(1000 + BOT_SIDEBOARD_DURATION_MS + 5000);
  await act(() => window.dispatchEvent(new Event("focus")));
  expect(expire).toHaveBeenCalledTimes(1);
  expect(expire).toHaveBeenCalledWith(base);
  await act(() => vi.advanceTimersByTime(BOT_SIDEBOARD_DURATION_MS));
  expect(expire).toHaveBeenCalledTimes(1);
});
