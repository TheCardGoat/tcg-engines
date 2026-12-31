// @vitest-environment jsdom
import { act, useEffect, useLayoutEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { createSimulatorAnimationScope } from "./provider/createSimulatorAnimationScope";

const preference = vi.hoisted(() => ({ reduced: false }));
vi.mock("motion/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("motion/react")>()),
  useReducedMotion: () => preference.reduced,
}));
const motionGlobal = globalThis as typeof globalThis & {
  __TCG_TEST_DISABLE_SIMULATOR_MOTION__?: boolean;
};
const original = motionGlobal.__TCG_TEST_DISABLE_SIMULATOR_MOTION__;
let root: Root | undefined;
let container: HTMLDivElement | undefined;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = undefined;
  preference.reduced = false;
  motionGlobal.__TCG_TEST_DISABLE_SIMULATOR_MOTION__ = original;
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("a slow commit keeps contact on the visual clock and plays overdue cues immediately", async () => {
  vi.useFakeTimers();
  const now = vi.spyOn(performance, "now").mockReturnValue(100);
  motionGlobal.__TCG_TEST_DISABLE_SIMULATOR_MOTION__ = false;
  const Animation = createSimulatorAnimationScope<number>();
  const scheduled = vi.fn();
  function Harness() {
    const actions = Animation.useActions();
    const { phase } = Animation.useStatus();
    useEffect(() => {
      actions.enqueue({
        state: 1,
        version: 1,
        plan: {
          id: "play",
          version: 2,
          steps: [
            { id: "move", type: "hold", startAtMs: 50, durationMs: 0, audioCue: "card.move" },
            { id: "landing", type: "hold", startAtMs: 500, durationMs: 0, audioCue: "card.play" },
          ],
        },
      });
    }, [actions]);
    useLayoutEffect(() => {
      // Geometry capture consumed 70 ms before the audio scheduler ran.
      if (phase === "running") now.mockReturnValue(170);
    }, [phase]);
    return null;
  }
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(
      <Animation.Root
        sessionKey="slow-commit"
        initialState={0}
        initialVersion={0}
        projection={{ getEntity: () => null, getZone: () => null }}
        entityRenderer={() => null}
        viewerSeatId="p1"
        animationSpeed="normal"
        onScheduleAudio={scheduled}
      >
        <Harness />
      </Animation.Root>,
    );
  });
  await act(async () => vi.advanceTimersToNextFrame());
  expect(scheduled).toHaveBeenCalledExactlyOnceWith([
    { planId: "play", stepId: "move", cue: "card.move", startAtMs: 0 },
    { planId: "play", stepId: "landing", cue: "card.play", startAtMs: 280 },
  ]);
});

test.each(["reduced", "off", "harness"] as const)(
  "%s playback settles all queued state and preserves the appropriate sound feedback",
  async (mode) => {
    preference.reduced = mode === "reduced";
    motionGlobal.__TCG_TEST_DISABLE_SIMULATOR_MOTION__ = mode === "harness";
    const Animation = createSimulatorAnimationScope<number>();
    const scheduled = vi.fn();
    const cancelled = vi.fn();
    let latest = { state: 0, blocked: true };
    function Harness() {
      const actions = Animation.useActions();
      const snapshot = Animation.useState();
      const gate = Animation.useCommandGate();
      latest = { state: snapshot.presentationState ?? 0, blocked: gate.isBlocked };
      useEffect(() => {
        for (const version of [1, 2]) {
          actions.enqueue({
            state: version,
            version,
            plan: {
              id: `play-${version}`,
              version: 2,
              steps: [
                {
                  id: "contact",
                  type: "hold",
                  startAtMs: 500,
                  durationMs: 0,
                  audioCue: "card.play",
                },
              ],
            },
          });
        }
      }, [actions]);
      return null;
    }
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () => {
      root?.render(
        <Animation.Root
          sessionKey={mode}
          initialState={0}
          initialVersion={0}
          projection={{ getEntity: () => null, getZone: () => null }}
          entityRenderer={() => null}
          viewerSeatId="p1"
          animationSpeed={mode === "off" ? "off" : "normal"}
          onScheduleAudio={scheduled}
          onCancelAudio={cancelled}
        >
          <Harness />
        </Animation.Root>,
      );
    });
    expect(latest).toEqual({ state: 2, blocked: false });
    expect(cancelled).toHaveBeenCalled();
    expect(scheduled).toHaveBeenCalledWith(
      mode === "harness"
        ? []
        : [1, 2].map((version) => ({
            planId: `play-${version}`,
            stepId: "contact",
            cue: "card.play",
            startAtMs: 0,
          })),
    );
    expect(cancelled.mock.invocationCallOrder.at(-1)).toBeLessThan(
      scheduled.mock.invocationCallOrder[0]!,
    );
  },
);
