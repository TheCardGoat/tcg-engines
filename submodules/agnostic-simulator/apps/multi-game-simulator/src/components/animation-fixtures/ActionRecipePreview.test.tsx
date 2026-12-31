// @vitest-environment jsdom
import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ACTION_PRESENTATIONS } from "@tcg/simulator-presentation/action-recipes";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { ACTION_PREVIEW_CASES, ActionRecipePreview } from "./ActionRecipePreview";

const audio = vi.hoisted(() => ({
  initSimulatorSoundService: vi.fn(() => new Promise<void>(() => {})),
  playSimulatorSound: vi.fn(),
}));
vi.mock("@tcg/simulator-presentation/audio/sound-service", () => audio);

const fixture = vi.hoisted(() => ({ fault: "" }));
vi.mock("@tcg/simulator-presentation/effects", async (importOriginal) => {
  const effects = await importOriginal<typeof import("@tcg/simulator-presentation/effects")>();
  const Original = effects.ActionFeedbackOverlay;
  return {
    ...effects,
    ActionFeedbackOverlay: (props: React.ComponentProps<typeof Original>) => (
      <Original
        {...props}
        onCue={(cue, id) => {
          if (fixture.fault === "missing") return;
          if (fixture.fault === "error") return props.onError?.(new Error("Renderer unavailable"));
          if (fixture.fault === "duplicate") props.onCue(cue, id);
          props.onCue(fixture.fault === "wrong" ? "card.draw" : cue, id);
        }}
      />
    ),
  };
});

beforeEach(() => {
  vi.stubGlobal("__TCG_TEST_DISABLE_SIMULATOR_MOTION__", false);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(100, 60, 110, 154),
  );
});

afterEach(() => {
  cleanup();
  fixture.fault = "";
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const preview = (muted: boolean) => (
  <StrictMode>
    <ActionRecipePreview speed="off" reduced={false} muted={muted} />
  </StrictMode>
);

test("all production actions settle with their expected cue counts when muted and instant", async () => {
  expect(new Set(ACTION_PREVIEW_CASES.map((item) => item.action))).toEqual(
    new Set(Object.keys(ACTION_PRESENTATIONS)),
  );
  const { container } = render(preview(true));
  click("Run all");
  await waitFor(
    () => {
      expect(container.querySelectorAll('[data-result="passed"]')).toHaveLength(
        ACTION_PREVIEW_CASES.length,
      );
    },
    { timeout: 5000 },
  );
  expect(audio.initSimulatorSoundService).not.toHaveBeenCalled();
  expect(audio.playSimulatorSound).not.toHaveBeenCalled();
});

test("repeated hits report each contact while recordings load and are cancelled on unmount", async () => {
  const view = render(preview(false));
  click("Two damage hits");
  await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Settled"));
  expect(audio.initSimulatorSoundService).toHaveBeenCalledOnce();
  expect(audio.playSimulatorSound.mock.calls.map(([cue]) => cue)).toEqual([
    "combat.hit",
    "combat.hit",
  ]);
  const permitted = audio.playSimulatorSound.mock.calls[0]![1];
  expect(permitted()).toBe(true);
  view.unmount();
  expect(permitted()).toBe(false);
});

test("unmuting cannot start a stale recording and replay uses the current preference", async () => {
  const view = render(preview(false));
  click("Buff");
  await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Settled"));
  const permitted = audio.playSimulatorSound.mock.calls[0]![1];
  expect(permitted()).toBe(true);
  view.rerender(preview(true));
  view.rerender(preview(false));
  expect(permitted()).toBe(false);
  click("Replay");
  await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Settled"));
  expect(audio.playSimulatorSound.mock.calls[1]![1]()).toBe(true);
});

test.each([
  ["missing", "Missing cue"],
  ["duplicate", "Duplicate cue"],
  ["wrong", "Expected stat.increase"],
  ["error", "Renderer unavailable"],
])("marks a failed action when a callback has a %s fault", async (fault, detail) => {
  fixture.fault = fault;
  render(preview(true));
  click("Buff");
  await waitFor(() => expect(screen.getByRole("status").textContent).toContain(detail));
  expect(screen.getByRole("button", { name: "Buff" }).dataset.result).toBe("failed");
});

test("Stop cancels playback and changing speed clears superseded results", () => {
  const view = render(preview(false));
  click("Run all");
  click("Stop");
  expect(screen.getByRole("status").textContent).toBe("Stopped");
  view.rerender(<ActionRecipePreview speed="fast" reduced={false} muted />);
  expect(screen.getByRole("status").textContent).toBe("Ready");
  expect(view.container.querySelector("[data-result=playing]")).toBeNull();
});
