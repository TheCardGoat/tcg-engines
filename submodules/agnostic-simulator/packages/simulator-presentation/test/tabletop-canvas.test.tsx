// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import type { ReactNode } from "react";

const setup = vi.hoisted(() => ({ fail: false, crash: false, getContext: vi.fn() }));
vi.mock("@react-three/fiber", async () => {
  const { forwardRef, useImperativeHandle, useLayoutEffect, useRef } = await import("react");
  return {
    events: () => ({}),
    Canvas: forwardRef<HTMLCanvasElement, { fallback?: ReactNode }>(function MockCanvas(
      { fallback },
      ref,
    ) {
      if (setup.crash) throw new Error("Renderer unavailable");
      const canvas = useRef<HTMLCanvasElement>(null);
      // Match Fiber's order: publish canvas ref, then configure the renderer.
      useImperativeHandle(ref, () =>
        Object.assign(canvas.current!, { getContext: setup.getContext }),
      );
      useLayoutEffect(() => {
        if (setup.fail) canvas.current!.dispatchEvent(new Event("webglcontextcreationerror"));
      }, []);
      return <canvas ref={canvas}>{fallback}</canvas>;
    }),
    useThree: vi.fn(),
  };
});
import { TabletopCanvas } from "../src/TabletopCanvas";

beforeEach(() => {
  vi.stubGlobal("WebGL2RenderingContext", class {});
  setup.getContext.mockReturnValue({});
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  setup.fail = false;
  setup.crash = false;
  setup.getContext.mockReset();
});
it("reports a real initialization failure before onCreated exists", () => {
  setup.fail = true;
  const lost = vi.fn(),
    created = vi.fn();
  render(
    <TabletopCanvas onUnavailable={lost} onCreated={created} fallback={<span>Unavailable</span>} />,
  );
  expect(lost).toHaveBeenCalledOnce();
  expect(created).not.toHaveBeenCalled();
});
it("keeps fallback content out of the live board and removes listeners on unmount", () => {
  const lost = vi.fn();
  const view = render(<TabletopCanvas onUnavailable={lost} fallback={<span>Unavailable</span>} />);
  const canvas = view.container.querySelector("canvas")!;
  expect(lost).not.toHaveBeenCalled();
  expect(view.queryByText("Unavailable")).toBeNull();
  view.unmount();
  canvas.dispatchEvent(new Event("webglcontextcreationerror"));
  expect(lost).not.toHaveBeenCalled();
});

it("uses the fallback without allocating a canvas context when the WebGL 2 API is absent", () => {
  vi.stubGlobal("WebGL2RenderingContext", undefined);
  const view = render(<TabletopCanvas fallback="No WebGL 2" />);
  expect(setup.getContext).not.toHaveBeenCalled();
  expect(view.getByText("No WebGL 2")).toBeTruthy();
});

it("handles an unavailable WebGL context without waiting for a browser error event", () => {
  setup.getContext.mockReturnValue(null);
  const view = render(<TabletopCanvas fallback="Preview unavailable" />);
  expect(view.container.querySelector("canvas")).toBeNull();
  expect(view.getByText("Preview unavailable")).toBeTruthy();
});

it("replaces a failed canvas with a fallback even without an external callback", () => {
  const view = render(<TabletopCanvas fallback="Preview unavailable" />);
  const canvas = view.container.querySelector("canvas")!;
  fireEvent(canvas, new Event("webglcontextlost"));
  expect(view.container.querySelector("canvas")).toBeNull();
  expect(view.getByText("Preview unavailable")).toBeTruthy();
});

it("reports one failure to the latest owner and accepts a fresh canvas after retry", () => {
  const initial = vi.fn();
  const current = vi.fn();
  const view = render(<TabletopCanvas key="first" onUnavailable={initial} />);
  const canvas = view.container.querySelector("canvas")!;
  view.rerender(<TabletopCanvas key="first" onUnavailable={current} />);
  expect(setup.getContext).toHaveBeenCalledOnce();
  expect(view.container.querySelector("canvas")).toBe(canvas);
  fireEvent(canvas, new Event("webglcontextlost"));
  fireEvent(canvas, new Event("webglcontextcreationerror"));
  expect(initial).not.toHaveBeenCalled();
  expect(current).toHaveBeenCalledOnce();
  view.rerender(<TabletopCanvas key="retry" onUnavailable={current} />);
  const retry = view.container.querySelector("canvas")!;
  expect(retry).not.toBe(canvas);
  fireEvent(retry, new Event("webglcontextlost"));
  expect(current).toHaveBeenCalledTimes(2);
});

it("contains renderer exceptions and leaves match controls mounted across recovery", () => {
  const onUnavailable = vi.fn();
  const board = (key: number) => (
    <>
      <button>Match menu</button>
      <TabletopCanvas key={key} onUnavailable={onUnavailable} fallback="No graphics" />
    </>
  );
  setup.crash = true;
  const view = render(board(1), { onCaughtError: () => {} });
  const menu = view.getByRole("button", { name: "Match menu" });
  expect(onUnavailable).toHaveBeenCalledOnce();
  expect(view.getByText("No graphics")).toBeTruthy();
  expect(view.container.querySelector("canvas")).toBeNull();
  setup.crash = false;
  view.rerender(board(2));
  expect(view.getByRole("button")).toBe(menu);
  expect(view.container.querySelector("canvas")).toBeTruthy();
  expect(onUnavailable).toHaveBeenCalledOnce();
});
