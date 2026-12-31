// @vitest-environment jsdom
import { MantineProvider } from "@mantine/core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { CardInspectionDialog, CardInspectionLayout } from "./CardInspectionDialog";

let root: Root;
let container: HTMLDivElement;
const close = vi.fn();
beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    })),
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  close.mockClear();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});
function render(presentation: "dialog" | "immersive" = "immersive") {
  act(() =>
    root.render(
      <MantineProvider env="test">
        <CardInspectionDialog
          opened
          onClose={close}
          title="Inspect test unit"
          presentation={presentation}
        >
          <CardInspectionLayout artwork={<div>Card artwork</div>}>
            <button type="button">Inspect attached gear</button>
          </CardInspectionLayout>
        </CardInspectionDialog>
      </MantineProvider>,
    ),
  );
}
function click(selector: string, event = "click") {
  const target = document.querySelector(selector);
  expect(target).not.toBeNull();
  act(() => {
    target!.dispatchEvent(new MouseEvent(event, { bubbles: true }));
  });
}
test("the floating inspector retains a named dialog and does not dismiss from card actions", () => {
  render();
  const dialog = document.querySelector('[role="dialog"]');
  expect(dialog).not.toBeNull();
  const title = document.getElementById(dialog!.getAttribute("aria-labelledby")!);
  expect(title?.textContent).toBe("Inspect test unit");
  click('[aria-label="Card details and actions"] button');
  expect(close).not.toHaveBeenCalled();
  click('[data-testid="card-inspect-dismiss-layer"]', "pointerdown");
  expect(close).toHaveBeenCalledOnce();
});
test("the floating inspector can be dismissed by its close control and Escape", () => {
  render();
  click('[aria-label="Close card inspection"]');
  expect(close).toHaveBeenCalledOnce();
  close.mockClear();
  act(() => {
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  expect(close).toHaveBeenCalledOnce();
});
test("existing standard dialog consumers retain their normal title and layout", () => {
  render("dialog");
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain("Inspect test unit");
  expect(document.querySelector('[data-testid="card-inspect-stage"]')).toBeNull();
});
