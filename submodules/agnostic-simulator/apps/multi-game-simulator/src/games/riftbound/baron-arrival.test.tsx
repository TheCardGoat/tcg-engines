// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { projectRiftboundPractice } from "./practice-projection";
import { baronCardPose, useBaronArrival } from "./baron-arrival";

vi.mock("@tcg/simulator-presentation/audio/sound-service", () => ({
  playSimulatorSound: vi.fn(),
  preloadSimulatorSoundAsset: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function scenario() {
  const baron = getGameplayCard("unl-147-219");
  const chaosRune = getGameplayCard("ogn-166-298");
  const engine = new RiftboundTestEngine({
    p1: {
      hand: [baron],
      board: Array.from({ length: 18 }, () => ({ cardId: chaosRune })),
    },
  });
  const before = projectRiftboundPractice(engine.state);
  engine.playerOne.energy(10).power(chaosRune.id, 3).play(baron);
  engine.settle({ showdown: true, triggerOrder: "listed" });
  return {
    before,
    after: projectRiftboundPractice(engine.state),
    cardId: engine.playerOne.card(baron, "board").id,
  };
}

it.each([1400, 2400, 3600])(
  "reveals then lands the creating card once on the %s ms clock",
  (durationMs) => {
    vi.useFakeTimers();
    const { before, after, cardId } = scenario();
    const { result, rerender } = renderHook(
      ({ state, reduced }) => useBaronArrival(state, reduced, durationMs),
      { initialProps: { state: before, reduced: false } },
    );
    rerender({ state: after, reduced: false });
    expect(result.current).toMatchObject({ cardId, phase: "opening", durationMs });
    act(() => {
      vi.advanceTimersByTime(durationMs * 0.24);
    });
    expect(result.current?.phase).toBe("reveal");
    const resting = { x: -0.7, y: 0.08, z: 1.2, turn: -Math.PI / 2, scale: 0.8 };
    const field = { x: 0, z: 0, width: 3, depth: 2 };
    const reveal = baronCardPose(result.current, resting, field);
    expect(reveal.turn).toBe(0);
    expect(reveal.scale).toBeGreaterThan(resting.scale);
    const phoneReveal = baronCardPose(result.current, resting, {
      ...field,
      width: 1.12,
    });
    expect(phoneReveal.scale).toBeGreaterThan(resting.scale);
    expect(phoneReveal.scale).toBeLessThan(1.12);
    // An ordinary projection update cannot restart the reveal clock.
    rerender({ state: { ...after, scores: { p1: 2 } }, reduced: false });
    act(() => {
      vi.advanceTimersByTime(durationMs * 0.4);
    });
    expect(result.current).toMatchObject({ cardId, phase: "landing" });
    expect(baronCardPose(result.current, resting, field)).toBe(resting);
    act(() => {
      vi.advanceTimersByTime(durationMs * 0.36);
    });
    expect(result.current).toBeUndefined();
    rerender({ state: after, reduced: false });
    expect(result.current).toBeUndefined();
  },
);

it("cancels the reveal if Baron leaves and does not replay it at the existing Pit", () => {
  vi.useFakeTimers();
  const { before, after, cardId } = scenario();
  const { result, rerender } = renderHook((state) => useBaronArrival(state, false, 2400), {
    initialProps: before,
  });
  rerender(after);
  expect(result.current?.cardId).toBe(cardId);
  const departed = structuredClone(after);
  delete departed.cards[cardId];
  rerender(departed);
  expect(result.current).toBeUndefined();
  rerender(after);
  expect(result.current).toBeUndefined();
});

it("snaps to native placement when motion is disabled and never animates an initial Pit", () => {
  vi.useFakeTimers();
  const { before, after } = scenario();
  const { result, rerender, unmount } = renderHook(
    ({ state, reduced }) => useBaronArrival(state, reduced, 2400),
    { initialProps: { state: before, reduced: false } },
  );
  rerender({ state: after, reduced: false });
  expect(result.current).toBeDefined();
  rerender({ state: after, reduced: true });
  expect(result.current).toBeUndefined();
  rerender({ state: after, reduced: false });
  expect(result.current).toBeUndefined();
  unmount();
  const initial = renderHook(() => useBaronArrival(after, false, 2400));
  expect(initial.result.current).toBeUndefined();
});
