import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createRiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { RiftboundTabletop } from "./RiftboundTabletop";
import {
  CardInspectionDialog,
  CARD_PRESENTATION_LAYERS,
  SimulatorViewportSidebarToolsProvider,
} from "@tcg/simulator-ui";

vi.mock("./RiftboundArena", () => ({ RiftboundArena: () => <div>Board</div> }));
const orientation = vi.hoisted(() => ({ blocked: false }));
vi.mock("./use-riftbound-orientation", () => ({
  useRiftboundNeedsLandscape: () => orientation.blocked,
}));
vi.mock("./manual-feedback", () => ({ useManualFeedback: () => {} }));
vi.mock("./ManualCardFlights", () => ({
  useManualCardFlights: () => ({ layer: null, masked: new Set(), capture: vi.fn() }),
}));
vi.mock("../../simulator/settings/SimulatorSettingsButton", () => ({
  SimulatorSettingsButton: () => <button>Settings</button>,
}));
afterEach(() => {
  cleanup();
  orientation.blocked = false;
});

it("suspends portaled menu controls while the orientation notice is active", () => {
  const state = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: {}, owners: { p1: [], p2: [] } },
    {},
  );
  const view = () => (
    <MantineProvider env="test">
      <RiftboundTabletop state={state} viewerId="p1" />
    </MantineProvider>
  );
  const { rerender } = render(view());
  fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
  expect(screen.getByRole("dialog", { name: "Match menu" })).toBeTruthy();
  orientation.blocked = true;
  rerender(view());
  expect(screen.queryByRole("dialog", { name: "Match menu" })).toBeNull();
  orientation.blocked = false;
  rerender(view());
  expect(screen.getByRole("dialog", { name: "Match menu" })).toBeTruthy();
  fireEvent.click(
    within(screen.getByRole("dialog", { name: "Match menu" })).getByRole("button", {
      name: "Settings",
    }),
  );
  expect(screen.getByRole("dialog", { name: "Settings" })).toBeTruthy();
  orientation.blocked = true;
  rerender(view());
  expect(screen.queryByRole("dialog", { name: "Settings" })).toBeNull();
});

it("keeps route-provided debug export available in the replacement match menu", () => {
  const state = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: {}, owners: { p1: [], p2: [] } },
    {},
  );
  const download = vi.fn();
  render(
    <MantineProvider env="test">
      <SimulatorViewportSidebarToolsProvider
        tools={<button onClick={download}>Download debug history</button>}
      >
        <RiftboundTabletop state={state} viewerId="p1" />
      </SimulatorViewportSidebarToolsProvider>
    </MantineProvider>,
  );
  expect(screen.queryByRole("button", { name: "Download debug history" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
  expect(screen.getByRole("dialog", { name: "Match menu" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Download debug history" }));
  expect(download).toHaveBeenCalledOnce();
});

it("shows server feedback with the match panel collapsed and clears it with the conflict", () => {
  const state = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: {}, owners: { p1: [], p2: [] } },
    {},
  );
  const view = (conflict: string | null) => (
    <MantineProvider env="test">
      <RiftboundTabletop state={state} viewerId="p1" conflict={conflict} />
    </MantineProvider>
  );
  const { rerender } = render(view("This update was based on an older board."));
  expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toContain("older board");
  expect(screen.getByText("Board")).toBeTruthy();
  rerender(view(null));
  expect(screen.queryByRole("alert")).toBeNull();
});

it("keeps feedback above an open inspection and lets the player dismiss it", () => {
  const state = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: {}, owners: { p1: [], p2: [] } },
    {},
  );
  const dismiss = vi.fn();
  const view = (conflict: string | null) => (
    <MantineProvider env="test">
      <RiftboundTabletop
        state={state}
        viewerId="p1"
        conflict={conflict}
        onDismissConflict={dismiss}
      />
      <CardInspectionDialog opened title="Unit inspection" onClose={() => {}}>
        Card details
      </CardInspectionDialog>
    </MantineProvider>
  );
  const { rerender } = render(view(null));
  rerender(view("Card is not controlled by actor"));
  expect(screen.getByRole("dialog", { name: "Unit inspection" })).toBeTruthy();
  expect(Number(screen.getByRole("alert").style.zIndex)).toBeGreaterThan(
    CARD_PRESENTATION_LAYERS.focus + 1,
  );
  fireEvent.click(screen.getByRole("button", { name: "Dismiss table update" }));
  expect(dismiss).toHaveBeenCalledOnce();
});
