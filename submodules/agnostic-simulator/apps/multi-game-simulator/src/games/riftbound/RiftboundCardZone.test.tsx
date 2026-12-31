import { MantineProvider } from "@mantine/core";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import { projectRiftboundPractice } from "./practice-projection";
import type { RiftboundBoardInteraction } from "./automated-board-interactions";
import { RiftboundCardZone } from "./RiftboundCardZone";
afterEach(cleanup);
it("lets active identity targeting consume click and Enter, with inspection as fallback", async () => {
  const state = projectRiftboundPractice(
    new RiftboundTestEngine({ p1: { legend: "ogn-255-298" }, p2: {} }, [
      "ogn-278-298",
      "ogn-297-298",
    ]).state,
  );
  const onCard = vi.fn(() => true);
  const onInspect = vi.fn();
  const interaction: RiftboundBoardInteraction = {
    selectedIds: new Set(),
    candidateIds: new Set(),
    actionState: () => undefined,
    canDrag: () => false,
    canDrop: () => false,
    onCard,
    onZone: () => false,
    onDrop: () => false,
    onDragStart: () => {},
  };
  render(
    <MantineProvider>
      <RiftboundCardZone
        state={state}
        player="p1"
        zone="legend"
        label="Legend"
        local
        disabled
        selected={null}
        onSelect={() => {}}
        onInspect={onInspect}
        onMove={() => {}}
        onBrowse={() => {}}
        boardInteraction={interaction}
      />
    </MantineProvider>,
  );
  const user = userEvent.setup();
  const card = screen.getByRole("button", { name: "Ahri, Nine-Tailed Fox" });
  await user.click(card);
  card.focus();
  await user.keyboard("{Enter}");
  expect(onCard).toHaveBeenCalledTimes(2);
  expect(onInspect).not.toHaveBeenCalled();
  onCard.mockReturnValue(false);
  await user.click(card);
  card.focus();
  await user.keyboard("{Enter}");
  expect(onInspect).toHaveBeenCalledTimes(2);
});
