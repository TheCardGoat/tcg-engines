import { MantineProvider } from "@mantine/core";
import { advanceTimers } from "../../testing/advance-timers";
import { cleanup, render, screen } from "@testing-library/react";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import { afterEach, expect, it, vi } from "vitest";
import { RiftboundCardPopover } from "./RiftboundCardPopover";

vi.mock("./RiftboundCardFace", () => ({
  RiftboundCardFace: ({ entity }: { entity: SimulatorEntity }) => <img alt={entity.title} />,
}));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const entity: SimulatorEntity = {
  id: "rookie",
  title: "Pit Rookie",
  subtitle: "Unit",
  ownerId: "p1",
  kind: "card",
  face: "public",
  states: [],
  stats: [],
  traits: [],
};
function view(active: boolean, face: SimulatorEntity["face"] = "public") {
  return (
    <MantineProvider env="test">
      <RiftboundCardPopover entity={{ ...entity, face }} active={active}>
        <button>Card action</button>
      </RiftboundCardPopover>
    </MantineProvider>
  );
}
it("delays the preview and removes it when hover or drag state cancels it", () => {
  vi.useFakeTimers();
  const { rerender } = render(view(true));
  expect(screen.queryByRole("tooltip")).toBeNull();
  advanceTimers(250);
  expect(screen.getByRole("tooltip").getAttribute("aria-label")).toBe("Pit Rookie preview");
  rerender(view(false));
  expect(screen.queryByRole("tooltip")).toBeNull();
});
it("never exposes a concealed card even when preview is requested", () => {
  vi.useFakeTimers();
  render(view(true, "hidden"));
  advanceTimers(1000);
  expect(screen.queryByRole("tooltip")).toBeNull();
  expect(screen.queryByAltText("Pit Rookie")).toBeNull();
});
