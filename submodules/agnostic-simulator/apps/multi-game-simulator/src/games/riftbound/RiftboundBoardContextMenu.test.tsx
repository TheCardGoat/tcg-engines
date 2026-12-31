import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RiftboundBoardContextMenu, isRiftboundBoardMenuTarget } from "./RiftboundBoardContextMenu";

afterEach(cleanup);
it("opens only for empty board space and leaves card and field controls alone", () => {
  const { container } = render(
    <div>
      <canvas />
      <div data-riftbound-card="unit">
        <img alt="Unit" />
      </div>
      <button>
        <span>Field</span>
      </button>
      <div role="dialog">
        <p>Details</p>
      </div>
    </div>,
  );
  expect(isRiftboundBoardMenuTarget(container.querySelector("canvas"))).toBe(true);
  for (const selector of ["img", "span", "p"])
    expect(isRiftboundBoardMenuTarget(container.querySelector(selector))).toBe(false);
});
it("runs the chosen action once, closes the menu, and blocks disabled actions", () => {
  const run = vi.fn(),
    blocked = vi.fn(),
    close = vi.fn();
  render(
    <MantineProvider env="test">
      <RiftboundBoardContextMenu
        point={{ x: 10, y: 10 }}
        close={close}
        actions={[
          { id: "view", label: "View your trash", run },
          { id: "advance", label: "End turn", disabled: true, run: blocked },
        ]}
      />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("menuitem", { name: "End turn" }));
  expect(blocked).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("menuitem", { name: "View your trash" }));
  expect(run).toHaveBeenCalledTimes(1);
  expect(close).toHaveBeenCalled();
});
