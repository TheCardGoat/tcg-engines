// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { GrandArchiveDamageFeedback } from "./GrandArchiveDamageFeedback";
import { GRAND_ARCHIVE_VISUAL_FIXTURES } from "./fixtures";
import type { GrandArchiveHarnessFixture } from "./fixtureProjection";

const settings = vi.hoisted(() => ({ soundEnabled: true, reducedMotion: true }));
const play = vi.hoisted(() => vi.fn());
vi.mock("@tcg/simulator-presentation/settings", () => ({
  usePresentationSettings: () => settings,
}));
vi.mock("@tcg/simulator-presentation/audio/sound-service", () => ({ playSimulatorSound: play }));
const before = GRAND_ARCHIVE_VISUAL_FIXTURES.find((entry) => entry.id === "combat-damage")!;
const after = GRAND_ARCHIVE_VISUAL_FIXTURES.find((entry) => entry.id === "combat-result")!;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  settings.soundEnabled = true;
});

for (const muted of [false, true]) {
  it(`runs the shared reduced-motion renderer and groups simultaneous hit audio (muted=${muted})`, async () => {
    settings.soundEnabled = !muted;
    const animate = vi.fn((_frames: Keyframe[], _options: KeyframeAnimationOptions) => ({
      finished: Promise.resolve(),
      cancel: vi.fn(),
    }));
    const prior = Object.getOwnPropertyDescriptor(Element.prototype, "animate");
    Object.defineProperty(Element.prototype, "animate", { value: animate, configurable: true });
    const host = document.createElement("div");
    vi.spyOn(host, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 1000, 800));
    const positions = new Map(
      [...before.entities, ...after.entities].map((entity) => [
        entity.id,
        { left: 30, top: 30, width: 10, height: 20 },
      ]),
    );
    const ref = { current: host };
    const element = (fixture: GrandArchiveHarnessFixture) => (
      <GrandArchiveDamageFeedback
        fixture={fixture}
        positions={positions}
        host={ref}
        resetKey="p1"
      />
    );
    try {
      const view = render(element(before));
      expect(play).not.toHaveBeenCalled();
      await act(async () => view.rerender(element(after)));
      expect(animate).toHaveBeenCalled();
      for (const call of animate.mock.calls) {
        expect(call[0]).toEqual([{ opacity: 1 }, { opacity: 0 }]);
      }
      expect(play).toHaveBeenCalledTimes(muted ? 0 : 1);
      if (!muted) expect(play).toHaveBeenCalledWith("combat.hit", expect.any(Function));
      await act(async () => view.rerender(element(after)));
      expect(play).toHaveBeenCalledTimes(muted ? 0 : 1);
      expect(document.querySelector(".ga-damage-feedback")).toBeNull();
    } finally {
      if (prior) Object.defineProperty(Element.prototype, "animate", prior);
      else Reflect.deleteProperty(Element.prototype, "animate");
    }
  });
}
