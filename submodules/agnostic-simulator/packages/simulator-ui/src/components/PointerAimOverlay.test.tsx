// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vite-plus/test";
import { PointerAimOverlay } from "./PointerAimOverlay";

it("follows the pointer, snaps only to supplied legal targets, and restores the cursor", async () => {
  vi.useFakeTimers();
  const host = document.createElement("div");
  const source = document.createElement("div");
  source.id = "aim-source";
  const target = document.createElement("button");
  target.id = "aim-target";
  document.body.append(host, source, target);
  source.getBoundingClientRect = () =>
    ({ left: 800, top: 300, width: 100, height: 140 }) as DOMRect;
  target.getBoundingClientRect = () => ({ left: 200, top: 200, width: 80, height: 120 }) as DOMRect;
  const hit = vi.fn((): Element[] => []);
  Object.defineProperty(document, "elementsFromPoint", { configurable: true, value: hit });
  const root = createRoot(host);
  try {
    await act(async () =>
      root.render(
        <PointerAimOverlay sourceSelector="#aim-source" targetSelectors={["#aim-target"]} />,
      ),
    );
    await act(async () => {
      window.dispatchEvent(new MouseEvent("pointermove", { clientX: 450, clientY: 500 }));
      vi.advanceTimersByTime(20);
    });
    let end = document.querySelector('[data-testid="pointer-aim"] circle');
    expect(end?.getAttribute("cx")).toBe("450");
    expect(end?.getAttribute("cy")).toBe("500");
    hit.mockReturnValue([target]);
    await act(async () => {
      window.dispatchEvent(new MouseEvent("pointermove", { clientX: 205, clientY: 210 }));
      vi.advanceTimersByTime(20);
    });
    end = document.querySelector('[data-testid="pointer-aim"] circle');
    expect(end?.getAttribute("cx")).toBe("240");
    expect(end?.getAttribute("cy")).toBe("260");
    expect(document.querySelector('[data-snapped="true"]')).not.toBeNull();
    expect(document.documentElement.getAttribute("data-card-aiming")).toBe("true");
  } finally {
    await act(async () => root.unmount());
    host.remove();
    source.remove();
    target.remove();
    Reflect.deleteProperty(document, "elementsFromPoint");
    vi.useRealTimers();
  }
  expect(document.documentElement.hasAttribute("data-card-aiming")).toBe(false);
});
