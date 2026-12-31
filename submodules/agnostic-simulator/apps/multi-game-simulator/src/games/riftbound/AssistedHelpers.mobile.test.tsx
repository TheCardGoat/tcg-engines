import { useState } from "react";
import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SimulatorViewportShell } from "@tcg/simulator-ui";
import { createRiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { AssistedHelpers } from "./AssistedHelpers";
afterEach(cleanup);
it("closes the mobile match drawer while preserving the helper draft and visible board", () => {
  const dispatch = vi.fn();
  const state = createRiftboundClientMatchStateV1(
    ["a", "b"],
    { cardInstances: {}, owners: { a: [], b: [] } },
    {},
  );
  function Harness() {
    const [host, setHost] = useState<HTMLDivElement | null>(null);
    const sidebar = <div ref={setHost} />;
    return (
      <MantineProvider env="test">
        <SimulatorViewportShell
          layoutOverride="mobile"
          sidebar={sidebar}
          mobilePanel={sidebar}
          mobileTopRail={({ openSidebar }) => (
            <button onClick={openSidebar}>Open match panel</button>
          )}
          tabletop={<button>Board action</button>}
        >
          <AssistedHelpers
            state={state}
            viewerId="a"
            disabled={false}
            dispatch={dispatch}
            triggerHost={host}
          />
        </SimulatorViewportShell>
      </MantineProvider>
    );
  }
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "Open match panel" }));
  expect(screen.getByRole("dialog")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Gameplay helpers" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(
    screen.getByRole("region", { name: "Gameplay helpers" }).getAttribute("data-placement"),
  ).toBe("bottom");
  expect(screen.getByRole("button", { name: "Board action" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Open match panel" }));
  expect(screen.getByRole("dialog")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Close Match activity" }));
  fireEvent.click(screen.getByRole("button", { name: "Review changes" }));
  expect(screen.getByText("Keep your current hand.")).toBeTruthy();
  expect(dispatch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Apply confirmed changes" }));
  expect(dispatch).toHaveBeenCalledOnce();
  expect(screen.queryByRole("region", { name: "Gameplay helpers" })).toBeNull();
});
