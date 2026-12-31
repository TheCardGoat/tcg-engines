// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vite-plus/test";

import { useCompactLandscapeViewport, useLayoutMode } from "./use-layout-mode.ts";

function Probe() {
  return (
    <span>
      {useLayoutMode()}:{useCompactLandscapeViewport() ? "compact" : "standard"}
    </span>
  );
}

afterEach(cleanup);

describe("useLayoutMode", () => {
  it("keeps a short-height phone landscape in the mobile layout", async () => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 844 });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 390 });

    render(<Probe />);

    await waitFor(() => expect(screen.getByText("mobile:compact")).not.toBeNull());
  });

  it.each([
    [1024, "mobile"],
    [1280, "desktop"],
  ])("uses %s-pixel short windows as %s without a coarse pointer", (width, layout) => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 480 });
    render(<Probe />);
    expect(screen.getByText(`${layout}:standard`)).toBeTruthy();
  });

  it("keeps portrait phones at the standard field-card size", async () => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 320 });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 568 });

    render(<Probe />);

    await waitFor(() => expect(screen.getByText("mobile:standard")).not.toBeNull());
  });
});
