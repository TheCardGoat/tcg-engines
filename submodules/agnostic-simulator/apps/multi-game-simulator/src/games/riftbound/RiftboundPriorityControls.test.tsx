import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SimulatorSettingsButton } from "../../simulator/settings/SimulatorSettingsButton";
import { RiftboundPrioritySettings } from "./RiftboundPrioritySettings";
import { RiftboundPriorityControls } from "./RiftboundPriorityControls";

afterEach(cleanup);

it("arms and cancels holds without adding permanent action text", () => {
  const onChange = vi.fn();
  const view = (held: boolean, disabled = false) => (
    <MantineProvider env="test">
      <RiftboundPriorityControls
        preferences={{ mode: "auto", holdNext: held, skipResourceOnly: true }}
        disabled={disabled}
        onChange={onChange}
      />
    </MantineProvider>
  );
  const { rerender } = render(view(false));
  expect(screen.getByRole("group", { name: "Priority controls" }).textContent).toBe("");
  fireEvent.click(screen.getByRole("button", { name: "Hold next priority window" }));
  expect(onChange).toHaveBeenLastCalledWith({ type: "setPriority", holdNext: true });
  expect(screen.getAllByRole("button")).toHaveLength(1);
  rerender(view(true));
  const hold = screen.getByRole("button", { name: "Cancel next priority hold" });
  expect(hold.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(hold);
  expect(onChange).toHaveBeenLastCalledWith({ type: "setPriority", holdNext: false });

  rerender(view(true, true));
  onChange.mockClear();
  fireEvent.click(screen.getByRole("button", { name: "Cancel next priority hold" }));
  expect(onChange).not.toHaveBeenCalled();
});

it("explains mode and resource preferences in the existing game settings tab", () => {
  const onChange = vi.fn();
  render(
    <MantineProvider env="test">
      <SimulatorSettingsButton
        gameSettings={
          <RiftboundPrioritySettings
            preferences={{ mode: "auto", holdNext: false, skipResourceOnly: true }}
            onChange={onChange}
          />
        }
      />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Settings" }));
  fireEvent.click(screen.getByRole("tab", { name: "Game" }));
  expect(screen.getByText(/Your turn never ends automatically/)).toBeTruthy();
  fireEvent.click(screen.getByRole("switch", { name: "Auto-pass empty response windows" }));
  expect(onChange).toHaveBeenLastCalledWith({ type: "setPriority", mode: "full-control" });
  fireEvent.click(screen.getByRole("switch", { name: "Skip basic resource-only windows" }));
  expect(onChange).toHaveBeenLastCalledWith({ type: "setPriority", skipResourceOnly: false });
});
