// @vitest-environment jsdom
import { act, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { DamageStrikeOverlay } from "../src/DamageStrikeOverlay";

const strike = {
  key: 1,
  localImpacts: true,
  fromX: 0,
  fromY: 0,
  targets: [{ x: 20, y: 30, amount: 2 }],
};
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

test("instant damage emits one contact and completes without an animation", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host),
    onImpact = vi.fn(),
    onDone = vi.fn();
  await act(async () =>
    root.render(
      <StrictMode>
        <DamageStrikeOverlay
          strike={strike}
          reduced={false}
          speed="off"
          onImpact={onImpact}
          onDone={onDone}
        />
      </StrictMode>,
    ),
  );
  expect(onImpact).toHaveBeenCalledOnce();
  expect(onDone).toHaveBeenCalledOnce();
  await act(async () => root.unmount());
});

test("reduced damage scales the fade and hold with the chosen speed", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  document.body.append(host);
  const animate = vi.fn((_frames: Keyframe[], _options: KeyframeAnimationOptions) => ({
    finished: Promise.resolve(),
    cancel: vi.fn(),
  }));
  Object.defineProperty(Element.prototype, "animate", { value: animate, configurable: true });
  const root = createRoot(host),
    onImpact = vi.fn(),
    onDone = vi.fn();
  try {
    await act(async () =>
      root.render(
        <StrictMode>
          <DamageStrikeOverlay
            strike={strike}
            reduced
            speed="fast"
            onImpact={onImpact}
            onDone={onDone}
          />
        </StrictMode>,
      ),
    );
    expect(animate).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ duration: 91, delay: 56 }),
    );
    expect(onImpact).toHaveBeenCalledOnce();
    expect(onDone).toHaveBeenCalledOnce();
  } finally {
    await act(async () => root.unmount());
    Reflect.deleteProperty(Element.prototype, "animate");
  }
});

for (const reduced of [false, true]) {
  test(`ordered hits retain separate contacts (reduced=${reduced})`, async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const host = document.createElement("div");
    document.body.append(host);
    const animate = vi.fn((_frames: Keyframe[], _options: KeyframeAnimationOptions) => ({
      finished: Promise.resolve(),
      cancel: vi.fn(),
    }));
    Object.defineProperty(Element.prototype, "animate", { value: animate, configurable: true });
    const root = createRoot(host),
      onImpact = vi.fn(),
      onDone = vi.fn();
    try {
      await act(async () =>
        root.render(
          <DamageStrikeOverlay
            strike={{
              ...strike,
              sequentialTargets: true,
              targets: [...strike.targets, { ...strike.targets[0]!, amount: 3 }],
            }}
            reduced={reduced}
            speed="fast"
            onImpact={onImpact}
            onDone={onDone}
          />,
        ),
      );
      expect(onImpact).toHaveBeenCalledTimes(2);
      expect(onDone).toHaveBeenCalledOnce();
      expect(animate.mock.calls[0]![1].delay).toBeCloseTo(56);
      expect(animate.mock.calls[1]![1].delay).toBeCloseTo(182);
    } finally {
      await act(async () => root.unmount());
      Reflect.deleteProperty(Element.prototype, "animate");
    }
  });
}

test("an aborted impact never starts or emits a late cue", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host),
    onImpact = vi.fn(),
    onDone = vi.fn();
  const controller = new AbortController();
  controller.abort();
  await act(async () =>
    root.render(
      <DamageStrikeOverlay
        strike={strike}
        reduced={false}
        speed="off"
        signal={controller.signal}
        onImpact={onImpact}
        onDone={onDone}
      />,
    ),
  );
  expect(onImpact).not.toHaveBeenCalled();
  expect(onDone).not.toHaveBeenCalled();
  await act(async () => root.unmount());
});

for (const mode of ["normal", "reduced", "off"] as const) {
  test(`simultaneous targets share a contact beat before the next hit (${mode})`, async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host),
      onImpact = vi.fn(),
      onDone = vi.fn();
    const animate = vi.fn((_frames: Keyframe[], _options: KeyframeAnimationOptions) => ({
      finished: Promise.resolve(),
      cancel: vi.fn(),
    }));
    Object.defineProperty(Element.prototype, "animate", { value: animate, configurable: true });
    try {
      await act(async () =>
        root.render(
          <DamageStrikeOverlay
            strike={{
              ...strike,
              sequentialTargets: true,
              targets: [
                { x: 10, y: 20, amount: 2, group: 0 },
                { x: 30, y: 40, amount: 3, group: 0 },
                { x: 10, y: 20, amount: 1, group: 1 },
              ],
            }}
            reduced={mode === "reduced"}
            speed={mode === "off" ? "off" : "fast"}
            onImpact={onImpact}
            onDone={onDone}
          />,
        ),
      );
      expect(onImpact).toHaveBeenCalledTimes(2);
      expect(onDone).toHaveBeenCalledOnce();
      if (mode === "off") expect(animate).not.toHaveBeenCalled();
      else {
        expect(animate.mock.calls.slice(0, 3).map((call) => call[1].delay)).toEqual([56, 56, 182]);
      }
    } finally {
      await act(async () => root.unmount());
      Reflect.deleteProperty(Element.prototype, "animate");
    }
  });
}
