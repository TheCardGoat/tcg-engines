import { MantineProvider } from "@mantine/core";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createRiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { BaronRift } from "./BaronRift";
import { useBaronArrival } from "./baron-arrival";
import { BARON_RIFT_SOUND_URL } from "./baron-audio";

const sound = vi.hoisted(() => ({ preload: vi.fn(), play: vi.fn() }));
vi.mock("@tcg/simulator-presentation/audio/sound-service", () => ({
  preloadSimulatorSoundAsset: sound.preload,
  playSimulatorSound: sound.play,
}));

function Entrance({
  state,
  reduced = false,
}: {
  state: Parameters<typeof useBaronArrival>[0];
  reduced?: boolean;
}) {
  const arrival = useBaronArrival(state, reduced, 2400);
  return <BaronRift arrival={arrival} bounds={{ left: 100, top: 100, width: 200, height: 300 }} />;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});
it("plays only when a Pit is added, and respects disabled motion", () => {
  vi.useFakeTimers();
  const before = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: {}, owners: { p1: [], p2: [] } },
    {},
  );
  const after = structuredClone(before);
  after.cards.pit = {
    id: "pit",
    cardId: "unl-t01",
    ownerId: "p1",
    zone: "battlefields",
    battlefieldZone: "battlefieldThree",
    face: "up",
    rotation: 0,
    position: { x: 0, y: 0 },
    counters: {},
  };
  const view = (state = before, reduced = false) => (
    <MantineProvider>
      <Entrance state={state} reduced={reduced} />
    </MantineProvider>
  );
  const { rerender, unmount } = render(view());
  expect(sound.preload).toHaveBeenCalledWith(BARON_RIFT_SOUND_URL);
  expect(sound.play).not.toHaveBeenCalled();
  expect(screen.queryByRole("status")).toBeNull();
  rerender(view(after));
  expect(sound.play).toHaveBeenCalledExactlyOnceWith(
    "effect.trigger",
    expect.any(Function),
    BARON_RIFT_SOUND_URL,
  );
  expect(screen.getByRole("status").textContent).toContain("Baron Pit");
  expect(screen.getByRole("status").querySelector("img")).toBeNull();
  act(() => {
    vi.advanceTimersByTime(2400);
  });
  expect(screen.queryByRole("status")).toBeNull();
  rerender(view({ ...after, scores: { p1: 1 } }));
  expect(sound.play).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("status")).toBeNull();
  rerender(view(before));
  rerender(view(after));
  expect(sound.play).toHaveBeenCalledTimes(2);
  const shouldPlay = sound.play.mock.calls[1]?.[1];
  expect(shouldPlay()).toBe(true);
  expect(screen.getByRole("status")).toBeTruthy();
  rerender(view(after, true));
  expect(sound.play).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole("status")).toBeNull();
  unmount();
  expect(shouldPlay()).toBe(false);
  render(view(after));
  expect(sound.play).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole("status")).toBeNull();
});

it("plays the entrance sound with reduced motion and invalidates it when the Pit leaves", () => {
  const before = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: {}, owners: { p1: [], p2: [] } },
    {},
  );
  const after = structuredClone(before);
  after.cards.pit = {
    id: "pit",
    cardId: "unl-t01",
    ownerId: "p1",
    zone: "battlefields",
    battlefieldZone: "battlefieldThree",
    face: "up",
    rotation: 0,
    position: { x: 0, y: 0 },
    counters: {},
  };
  const view = (state = before) => <Entrance state={state} reduced />;
  const { rerender } = render(view());
  rerender(view(after));
  expect(screen.queryByRole("status")).toBeNull();
  expect(sound.play).toHaveBeenCalledTimes(1);
  const shouldPlay = sound.play.mock.calls[0]?.[1];
  expect(shouldPlay()).toBe(true);
  rerender(view());
  expect(shouldPlay()).toBe(false);
});
