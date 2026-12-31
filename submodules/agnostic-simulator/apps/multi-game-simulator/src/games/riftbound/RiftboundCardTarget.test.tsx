import { DndContext } from "@dnd-kit/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import { RiftboundCardFace } from "./RiftboundCardFace";
import { RiftboundCardTarget } from "./RiftboundCardTarget";

afterEach(cleanup);

it("keeps loaded artwork mounted as opening and availability checks change drag permission", () => {
  const entity: SimulatorEntity = {
    id: "rookie",
    title: "Pit Rookie",
    subtitle: "Unit",
    kind: "card",
    ownerId: "p1",
    face: "public",
    states: [],
    stats: [],
    traits: [],
    imageUrl: "/pit-rookie.png",
  };
  const inspect = vi.fn();
  const view = (disabled: boolean) => (
    <DndContext>
      <RiftboundCardTarget
        id="card:rookie"
        inspectable
        disabled={disabled}
        aria-label="Pit Rookie"
        onKeyDown={(event) => {
          if (event.key === "Enter") inspect();
        }}
      >
        <RiftboundCardFace entity={entity} as="div" />
      </RiftboundCardTarget>
    </DndContext>
  );
  const { container, rerender } = render(view(true));
  const image = screen.getByAltText("Pit Rookie");
  fireEvent.load(image);
  expect(container.querySelector(".sim-card-face")?.getAttribute("data-card-face-state")).toBe(
    "ready",
  );
  rerender(view(false));
  expect(screen.getByAltText("Pit Rookie")).toBe(image);
  expect(container.querySelector(".sim-card-face")?.getAttribute("data-card-face-state")).toBe(
    "ready",
  );
  rerender(view(true));
  expect(screen.getByAltText("Pit Rookie")).toBe(image);
  expect(container.querySelector(".sim-card-face")?.getAttribute("data-card-face-state")).toBe(
    "ready",
  );
  const target = screen.getByRole("button", { name: "Pit Rookie" });
  expect(target.tabIndex).toBe(0);
  expect(target.getAttribute("aria-disabled")).not.toBe("true");
  expect(target.getAttribute("aria-roledescription")).toBeNull();
  expect(target.getAttribute("aria-describedby")).toBeNull();
  fireEvent.keyDown(target, { key: "Enter" });
  expect(inspect).toHaveBeenCalledTimes(1);
});
