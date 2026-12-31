import { MantineProvider } from "@mantine/core";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import type { RiftboundTabletopProps } from "./RiftboundTabletop";
import { BaronFixturePage } from "./BaronFixture.page";

const capture = vi.hoisted(() => vi.fn<(state: RiftboundClientMatchStateV1) => void>());
vi.mock("./RiftboundTabletop", () => ({
  RiftboundTabletop: ({
    state,
    sidebarExtra,
  }: Pick<RiftboundTabletopProps, "state" | "sidebarExtra">) => {
    capture(state);
    return <>{sidebarExtra}</>;
  },
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("runs the complete Baron fixture through the existing public engine API", async () => {
  const user = userEvent.setup();
  render(
    <MantineProvider env="test">
      <BaronFixturePage />
    </MantineProvider>,
  );
  const board = () => {
    const state = capture.mock.lastCall?.[0];
    if (!state) throw new Error("Fixture did not publish a board");
    return state;
  };
  const fields = () => Object.values(board().cards).filter((card) => card.zone === "battlefields");
  expect(fields()).toHaveLength(2);
  await user.click(screen.getByRole("button", { name: "Play Baron Nashor" }));
  expect(fields()).toHaveLength(3);
  await user.click(screen.getByRole("button", { name: "Resolve showdown" }));
  expect(board().scores?.p1).toBe(1);
  await user.click(screen.getByRole("button", { name: "Hide card at Baron Pit" }));
  expect(Object.values(board().cards).find((card) => card.hiddenAt)).toMatchObject({
    zone: "battlefieldThree",
    cardId: "ogn-094-298",
  });
  await user.click(screen.getByRole("button", { name: "View as opponent" }));
  expect(Object.values(board().cards).find((card) => card.hiddenAt)).toMatchObject({
    zone: "battlefieldThree",
    cardId: "",
  });
  await user.click(screen.getByRole("button", { name: "Return Baron to hand" }));
  expect(fields()).toHaveLength(3);
  expect(Object.values(board().cards).some((card) => card.zone === "battlefieldThree")).toBe(false);
  await user.click(screen.getByRole("button", { name: "Play second Baron" }));
  expect(fields()).toHaveLength(3);
  expect(Object.values(board().cards).find((card) => card.cardId === "unl-147a-219")).toMatchObject(
    { zone: "base" },
  );
  await user.click(screen.getByRole("button", { name: "Reset entrance" }));
  expect(fields()).toHaveLength(2);
});
