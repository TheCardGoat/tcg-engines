import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { applyAction, RiftboundTestEngine, type RiftboundCorrection } from "@tcg/riftbound-engine";
import { RiftboundTokenControl } from "./RiftboundTokenControl";
import { canAddCorrectionToken } from "./correction-tokens";
import { projectRiftboundPractice } from "./practice-projection";
import type { RiftboundCorrectionSession } from "./RiftboundCorrection";

afterEach(cleanup);
const fixture = () =>
  new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
    p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:1" }] },
  });
const session = (
  execute: RiftboundCorrectionSession["execute"] = vi.fn(() => true),
): RiftboundCorrectionSession => ({
  enabled: true,
  disabled: false,
  canRequest: true,
  request: vi.fn(),
  exit: vi.fn(),
  execute,
});

it("offers a shortcut only on your base and a battlefield you control", () => {
  const state = projectRiftboundPractice(fixture().state);
  expect(canAddCorrectionToken(state, "p1", "p1:base")).toBe(true);
  expect(canAddCorrectionToken(state, "p1", "p2:base")).toBe(false);
  expect(canAddCorrectionToken(state, "p1", "battlefield:0")).toBe(true);
  expect(canAddCorrectionToken(state, "p1", "battlefield:1")).toBe(false);
  expect(canAddCorrectionToken(state, "p1", "battlefield:2")).toBe(false);
  expect(
    canAddCorrectionToken(
      projectRiftboundPractice(new RiftboundTestEngine().state),
      "p1",
      "battlefield:0",
    ),
  ).toBe(false);
  render(
    <MantineProvider env="test">
      {(["p1:base", "p2:base", "battlefield:0", "battlefield:1"] as const).map((location) => (
        <RiftboundTokenControl
          key={location}
          state={state}
          viewerId="p1"
          location={location}
          label={location}
          correction={session()}
        />
      ))}
    </MantineProvider>,
  );
  expect(screen.getAllByRole("button")).toHaveLength(2);
});

it("creates the selected native token at the clicked battlefield and closes the picker", () => {
  const game = fixture();
  let native = game.state;
  const execute = vi.fn((command: RiftboundCorrection) => {
    const result = applyAction(native, "p1", { type: "manualCorrection", command });
    native = result.state;
    return result.ok;
  });
  render(
    <MantineProvider env="test">
      <RiftboundTokenControl
        state={projectRiftboundPractice(native)}
        viewerId="p1"
        location="battlefield:0"
        label="Battlefield I"
        correction={session(execute)}
      />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Add token to Battlefield I" }));
  fireEvent.change(screen.getByLabelText("Token"), { target: { value: "token:mech" } });
  fireEvent.click(screen.getByRole("button", { name: "Create token" }));
  expect(execute).toHaveBeenCalledExactlyOnceWith({
    kind: "token",
    cardId: "token:mech",
    player: "p1",
    location: "battlefield:0",
  });
  expect(Object.values(native.cards).filter((card) => card.cardId === "token:mech")).toMatchObject([
    { zone: "board", controller: "p1", location: "battlefield:0" },
  ]);
  expect(native.events.at(-1)?.type).toBe("manual_correction");
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("removes an open picker when battlefield control changes, and hides controls outside correction mode", () => {
  const game = fixture(),
    state = projectRiftboundPractice(game.state),
    correction = session();
  const view = render(
    <MantineProvider env="test">
      <RiftboundTokenControl
        state={state}
        viewerId="p1"
        location="battlefield:0"
        label="Battlefield I"
        correction={correction}
      />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Add token to Battlefield I" }));
  const changed = applyAction(game.state, "p2", {
    type: "manualCorrection",
    command: { kind: "battlefield", location: "battlefield:0", player: "p2" },
  });
  expect(changed.ok).toBe(true);
  view.rerender(
    <MantineProvider env="test">
      <RiftboundTokenControl
        state={projectRiftboundPractice(changed.state)}
        viewerId="p1"
        location="battlefield:0"
        label="Battlefield I"
        correction={correction}
      />
    </MantineProvider>,
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
  view.rerender(
    <MantineProvider env="test">
      <RiftboundTokenControl
        state={state}
        viewerId="p1"
        location="p1:base"
        label="your base"
        correction={{ ...correction, enabled: false }}
      />
    </MantineProvider>,
  );
  expect(screen.queryByRole("button")).toBeNull();
});

it("closes with Escape from the plus button without creating a token", () => {
  const correction = session();
  render(
    <MantineProvider env="test">
      <RiftboundTokenControl
        state={projectRiftboundPractice(fixture().state)}
        viewerId="p1"
        location="p1:base"
        label="your base"
        correction={correction}
      />
    </MantineProvider>,
  );
  const button = screen.getByRole("button", { name: "Add token to your base" });
  fireEvent.click(button);
  expect(screen.getByRole("button", { name: "Create token" })).toBeTruthy();
  fireEvent.keyDown(button, { key: "Escape" });
  expect(screen.queryByRole("button", { name: "Create token" })).toBeNull();
  expect(correction.execute).not.toHaveBeenCalled();
});
