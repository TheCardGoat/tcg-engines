import { MantineProvider } from "@mantine/core";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { createRiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { CardTabletopControls } from "./CardTabletopControls";

afterEach(cleanup);

it("suspends an already-open marker menu while saving and resumes it afterward", async () => {
  const state = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: { u: "unit" }, owners: { p1: ["u"], p2: [] } },
    { unit: { name: "Unit", cardType: "unit", domains: [], might: 4 } },
  );
  const dispatch = vi.fn();
  const user = userEvent.setup();
  const view = (disabled: boolean) => (
    <MantineProvider env="test">
      <CardTabletopControls
        card={state.cards.u!}
        state={state}
        disabled={disabled}
        dispatch={dispatch}
      />
    </MantineProvider>
  );
  const { rerender } = render(view(false));
  await user.click(screen.getByRole("button", { name: "Markers & gear" }));
  const clear = await screen.findByRole<HTMLButtonElement>("button", {
    name: "Clear your turn markers",
  });
  rerender(view(true));
  expect(clear.matches(":disabled")).toBe(true);
  await user.click(clear);
  expect(dispatch).not.toHaveBeenCalled();
  rerender(view(false));
  expect(clear.matches(":disabled")).toBe(false);
  await user.click(clear);
  expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: "clear_markers", scope: "turn" });
});
