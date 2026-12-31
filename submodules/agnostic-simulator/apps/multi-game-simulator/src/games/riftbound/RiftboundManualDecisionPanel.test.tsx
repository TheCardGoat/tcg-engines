import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createPortal } from "react-dom";
import { RiftboundManualDecisionPanel } from "./RiftboundManualDecisionPanel";
const orientation = vi.hoisted(() => ({ blocked: false }));
vi.mock("./use-riftbound-orientation", () => ({
  useRiftboundNeedsLandscape: () => orientation.blocked,
}));
const controls = vi.hoisted(() => ({
  sidebarOpen: true,
  openSidebar: vi.fn(),
  closeSidebar: vi.fn(),
  toggleSidebar: vi.fn(),
}));
vi.mock("@tcg/simulator-ui", async (original) => ({
  ...(await original<typeof import("@tcg/simulator-ui")>()),
  useSimulatorViewportControls: () => controls,
  useSimulatorViewportLayout: () => "desktop",
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  controls.sidebarOpen = true;
  orientation.blocked = false;
});
it("uses the open sidebar footprint without resizing the board or locking document scroll", () => {
  render(
    <RiftboundManualDecisionPanel opened title="Showdown" onClose={() => {}}>
      Decision
    </RiftboundManualDecisionPanel>,
  );
  const panel = screen.getByRole("region", { name: "Showdown" });
  expect(panel.getAttribute("data-placement")).toBe("sidebar");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(panel.hasAttribute("aria-modal")).toBe(false);
  expect(document.body.style.overflow).toBe("");
  expect(controls.openSidebar).not.toHaveBeenCalled();
  expect(controls.closeSidebar).not.toHaveBeenCalled();
});
it("uses an edge panel while the sidebar is closed, without opening it", () => {
  controls.sidebarOpen = false;
  render(
    <RiftboundManualDecisionPanel opened title="Damage" onClose={() => {}}>
      Decision
    </RiftboundManualDecisionPanel>,
  );
  expect(screen.getByRole("region", { name: "Damage" }).getAttribute("data-placement")).toBe(
    "edge",
  );
  expect(controls.openSidebar).not.toHaveBeenCalled();
});
it("supports Escape without committing a decision and restores the previous focus", () => {
  const close = vi.fn();
  const trigger = document.createElement("button");
  document.body.append(trigger);
  trigger.focus();
  const { rerender } = render(
    <RiftboundManualDecisionPanel opened title="Damage" onClose={close}>
      <input aria-label="Damage amount" />
    </RiftboundManualDecisionPanel>,
  );
  const input = screen.getByLabelText("Damage amount");
  input.focus();
  fireEvent.keyDown(input, { key: "Escape" });
  expect(close).toHaveBeenCalledOnce();
  rerender(
    <RiftboundManualDecisionPanel opened={false} title="Damage" onClose={close}>
      Decision
    </RiftboundManualDecisionPanel>,
  );
  expect(document.activeElement).toBe(trigger);
  trigger.remove();
});

it("closes an inspection on outside pointer input and keeps inside controls usable", () => {
  const close = vi.fn();
  const action = vi.fn();
  render(
    <>
      <button onClick={action}>Board action</button>
      <RiftboundManualDecisionPanel opened closeOnClickOutside title="Card" onClose={close}>
        <button>Inside control</button>
        {createPortal(<button>Popup control</button>, document.body)}
      </RiftboundManualDecisionPanel>
    </>,
  );
  fireEvent.pointerDown(screen.getByRole("button", { name: "Inside control" }));
  fireEvent.pointerDown(screen.getByRole("button", { name: "Popup control" }));
  expect(close).not.toHaveBeenCalled();
  const outside = screen.getByRole("button", { name: "Board action" });
  fireEvent.pointerDown(outside);
  fireEvent.click(outside);
  expect(close).toHaveBeenCalledOnce();
  expect(action).toHaveBeenCalledOnce();
});

it("does not dismiss decision panels on outside input unless enabled", () => {
  const close = vi.fn();
  const { rerender } = render(
    <RiftboundManualDecisionPanel opened title="Damage" onClose={close}>
      Decision
    </RiftboundManualDecisionPanel>,
  );
  fireEvent.pointerDown(document.body);
  expect(close).not.toHaveBeenCalled();
  rerender(
    <RiftboundManualDecisionPanel opened={false} closeOnClickOutside title="Card" onClose={close}>
      Inspection
    </RiftboundManualDecisionPanel>,
  );
  fireEvent.pointerDown(document.body);
  expect(close).not.toHaveBeenCalled();
});

it("suspends portaled content during rotation and preserves the original focus return", () => {
  const trigger = document.createElement("button");
  document.body.append(trigger);
  trigger.focus();
  const panel = (opened: boolean) => (
    <RiftboundManualDecisionPanel opened={opened} title="Spell" onClose={() => {}}>
      Rules
    </RiftboundManualDecisionPanel>
  );
  const { rerender } = render(panel(true));
  orientation.blocked = true;
  rerender(panel(true));
  expect(screen.queryByRole("region", { name: "Spell" })).toBeNull();
  orientation.blocked = false;
  rerender(panel(true));
  expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Spell" }));
  rerender(panel(false));
  expect(document.activeElement).toBe(trigger);
  trigger.remove();
});
