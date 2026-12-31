// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vite-plus/test";
import { PointerDraggable } from "./PointerDraggable";

it("allows disabled drag sources to retain caller-owned inspection and selection semantics", () => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    act(() =>
      root.render(
        <PointerDraggable id="card" disabled>
          Card
        </PointerDraggable>,
      ),
    );
    const target = container.firstElementChild!;
    expect(target.getAttribute("aria-disabled")).toBe("true");
    act(() =>
      root.render(
        <PointerDraggable id="card" disabled aria-disabled={false} aria-pressed tabIndex={0}>
          Card
        </PointerDraggable>,
      ),
    );
    expect(container.firstElementChild).toBe(target);
    expect(target.getAttribute("data-drag-disabled")).toBe("true");
    expect(target.getAttribute("aria-disabled")).toBe("false");
    expect(target.getAttribute("aria-pressed")).toBe("true");
    expect(target.getAttribute("tabindex")).toBe("0");
  } finally {
    act(() => root.unmount());
    container.remove();
  }
});
