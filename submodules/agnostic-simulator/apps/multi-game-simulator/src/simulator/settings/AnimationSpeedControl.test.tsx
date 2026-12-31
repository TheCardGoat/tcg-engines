// @vitest-environment jsdom
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";

import { PresentationSettingsProvider } from "@tcg/simulator-presentation/settings";
import { useSimulatorMotion } from "./useSimulatorMotion";
import { AnimationSpeedControl } from "./AnimationSpeedControl";
import { SimulatorSettingsProvider } from "./SimulatorSettingsProvider";
import { SIMULATOR_ANIMATION_SPEED_STORAGE_KEY } from "./simulator-settings";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("AnimationSpeedControl", () => {
  test("lets the player pick Lorcana-style animation speed buckets", () => {
    render(
      <SimulatorSettingsProvider>
        <AnimationSpeedControl />
      </SimulatorSettingsProvider>,
    );

    const control = screen.getByLabelText("Animation speed") as HTMLSelectElement;
    expect(control.value).toBe("normal");

    fireEvent.change(control, { target: { value: "slow" } });
    expect(control.value).toBe("slow");
    expect(window.localStorage.getItem(SIMULATOR_ANIMATION_SPEED_STORAGE_KEY)).toBe("slow");
  });
});

function MotionProbe() {
  const { speed, reducedMotion } = useSimulatorMotion();
  return (
    <output data-testid="effective-speed" data-reduced={reducedMotion}>
      {speed}
    </output>
  );
}

test("shares speed with nested boards and portal CSS without overwriting the saved speed", () => {
  const query = new EventTarget();
  let reduce = false;
  vi.stubGlobal("matchMedia", () => Object.assign(query, { matches: reduce }));
  const { unmount } = render(
    <SimulatorSettingsProvider>
      <AnimationSpeedControl />
      <PresentationSettingsProvider>
        <MotionProbe />
      </PresentationSettingsProvider>
    </SimulatorSettingsProvider>,
  );
  const control = screen.getByLabelText("Animation speed");
  const check = (speed: string, duration: string) => {
    const output = screen.getByTestId("effective-speed");
    expect(output.textContent).toBe(speed);
    expect(output.getAttribute("data-reduced")).toBe(String(speed === "off"));
    expect(
      getComputedStyle(document.documentElement).getPropertyValue("--tcg-motion-transfer"),
    ).toBe(duration);
  };
  check("normal", "392ms");
  fireEvent.change(control, { target: { value: "fast" } });
  check("fast", "196ms");
  reduce = true;
  act(() => {
    query.dispatchEvent(new Event("change"));
  });
  check("off", "0ms");
  expect(localStorage.getItem(SIMULATOR_ANIMATION_SPEED_STORAGE_KEY)).toBe("fast");
  reduce = false;
  act(() => {
    query.dispatchEvent(new Event("change"));
  });
  check("fast", "196ms");
  fireEvent.change(control, { target: { value: "off" } });
  check("off", "0ms");
  unmount();
  expect(getComputedStyle(document.documentElement).getPropertyValue("--tcg-motion-transfer")).toBe(
    "",
  );
});

test("hydrates the server timeline before applying a saved speed", async () => {
  const page = (
    <SimulatorSettingsProvider>
      <MotionProbe />
    </SimulatorSettingsProvider>
  );
  const container = document.createElement("div");
  container.innerHTML = renderToString(page);
  localStorage.setItem(SIMULATOR_ANIMATION_SPEED_STORAGE_KEY, "slow");
  const recover = vi.fn();
  let root: ReturnType<typeof hydrateRoot> | undefined;
  try {
    await act(async () => {
      root = hydrateRoot(container, page, { onRecoverableError: recover });
    });
    expect(recover).not.toHaveBeenCalled();
    expect(container.querySelector("output")?.textContent).toBe("slow");
    expect(container.querySelector("style")?.textContent).toContain("--tcg-motion-transfer:616ms");
    expect(localStorage.getItem(SIMULATOR_ANIMATION_SPEED_STORAGE_KEY)).toBe("slow");
  } finally {
    await act(async () => root?.unmount());
  }
});
