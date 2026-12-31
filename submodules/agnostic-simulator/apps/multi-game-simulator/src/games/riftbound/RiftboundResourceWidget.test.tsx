import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { afterEach, expect, it, vi } from "vitest";
import {
  createRiftboundClientMatchStateV1,
  reduceRiftboundClientMatchStateV1,
} from "@tcg/riftbound-tabletop";
import { RiftboundResourceWidget } from "./RiftboundResourceWidget";
afterEach(cleanup);
function fixture() {
  let state = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: { a: "body", b: "body", c: "mind" }, owners: { p1: ["a", "b", "c"], p2: [] } },
    {
      body: { name: "Body Rune", cardType: "Rune", domains: ["Body"] },
      mind: { name: "Mind Rune", cardType: "Rune", domains: ["Mind"] },
    },
  );
  state = reduceRiftboundClientMatchStateV1(state, {
    type: "channel_runes",
    count: 3,
    actorId: "p1",
    actionId: "channel",
    at: 1,
  });
  return reduceRiftboundClientMatchStateV1(state, {
    type: "add_rune_resources",
    energy: 2,
    power: { Body: 1, Universal: 1 },
    actorId: "p1",
    actionId: "effect",
    at: 2,
  });
}
function view(disabled = false, local = true) {
  const dispatch = vi.fn();
  render(
    <MantineProvider env="test">
      <RiftboundResourceWidget
        state={fixture()}
        player="p1"
        local={local}
        disabled={disabled}
        opened
        onChange={() => {}}
        dispatch={dispatch}
        duration={0}
      />
    </MantineProvider>,
  );
  return dispatch;
}
it("explains capacity separately from unspent resources, and spends Universal once", async () => {
  const dispatch = view();
  expect(await screen.findByText("5 Energy available")).toBeTruthy();
  expect(screen.getByText("3 ready basic runes + 2 unspent Energy.")).toBeTruthy();
  expect(screen.getByText("Rune Pool · unspent resources")).toBeTruthy();
  fireEvent.click(await screen.findByRole("button", { name: "Spend 1 Universal" }));
  expect(dispatch).toHaveBeenCalledExactlyOnceWith({
    type: "spend_rune_resources",
    energy: 0,
    power: { Universal: 1 },
  });
  fireEvent.click(screen.getByRole("button", { name: "Clear pool" }));
  expect(dispatch).toHaveBeenLastCalledWith({ type: "clear_rune_pool" });
});
it("offers explicit effect additions instead of inventing automatic card abilities", async () => {
  const dispatch = view();
  await screen.findByRole("button", { name: "Spend 1 Energy" });
  fireEvent.click(await screen.findByText("Add resources from an effect"));
  fireEvent.click(screen.getByRole("combobox", { name: "Resource" }));
  fireEvent.click(await screen.findByRole("option", { name: "Universal Power" }));
  fireEvent.click(await screen.findByRole("button", { name: "Add to Rune Pool" }));
  expect(dispatch).toHaveBeenCalledExactlyOnceWith({
    type: "add_rune_resources",
    energy: 0,
    power: { Universal: 1 },
  });
});
it.each([
  { disabled: true, local: true },
  { disabled: false, local: false },
])(
  "keeps read-only/opponent resources inspectable without mutation controls: %o",
  async ({ disabled, local }) => {
    const dispatch = view(disabled, local);
    expect(await screen.findByText("5 Energy available")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Spend 1/ })).toBeNull();
    expect(screen.queryByText("Add resources from an effect")).toBeNull();
    expect(screen.queryByRole("button", { name: "Clear pool" })).toBeNull();
    expect(dispatch).not.toHaveBeenCalled();
  },
);
