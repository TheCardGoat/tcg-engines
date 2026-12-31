import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MantineProvider } from "@mantine/core";
import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import { projectAutomatedBoardData } from "@tcg/riftbound-server-adapter/automated-presentation";
import { projectRiftboundPractice } from "./practice-projection";
import { RiftboundZoneTotals } from "./BattlefieldSummary";
import { battlefieldTotals } from "./arena-layout";
afterEach(cleanup);
function fixture(different = true) {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "rad-088-167", buff: 1 }] } }, [
    "ogn-280-298",
    different ? "ogn-294-298" : "ogn-297-298",
  ]);
  return { game, state: projectRiftboundPractice(game.state) };
}
it("keeps practice and hosted public estimates identical to the counter", () => {
  const { game, state } = fixture();
  expect(state.zoneMightPreviews).toEqual(
    projectAutomatedBoardData(game.state, "p1").zoneMightPreviews,
  );
  expect(battlefieldTotals(state, "p1", "base")).toEqual({
    might: 3,
    units: 1,
    unknownUnits: false,
  });
});
it("shows compact destination differences on hover and keeps explanations behind click", async () => {
  const { state } = fixture();
  render(
    <MantineProvider>
      <RiftboundZoneTotals state={state} player="p1" viewerId="p1" zone="base" />
    </MantineProvider>,
  );
  const counter = screen.getByRole("button", { name: /Your base: 3 might/ });
  const user = userEvent.setup();
  await user.hover(counter);
  expect(await screen.findByLabelText("Attacking: 5 Might")).toBeTruthy();
  expect(screen.getByLabelText("Attacking: 6 Might")).toBeTruthy();
  expect(screen.queryByText(/Movement and combat triggers/)).toBeNull();
  await user.click(counter);
  expect(await screen.findByText(/Movement and combat triggers/)).toBeTruthy();
  await user.unhover(counter);
  expect(screen.getByText(/Movement and combat triggers/)).toBeTruthy();
  await user.keyboard("{Escape}");
  expect(counter.getAttribute("aria-expanded")).toBe("false");
});
it("collapses equal destinations to a single icon row and supports keyboard focus", async () => {
  const { state } = fixture(false);
  render(
    <MantineProvider>
      <RiftboundZoneTotals state={state} player="p1" viewerId="p1" zone="base" />
    </MantineProvider>,
  );
  fireEvent.focus(screen.getByRole("button", { name: /Your base: 3 might/ }));
  expect(await screen.findAllByLabelText("Attacking: 5 Might")).toHaveLength(1);
  expect(screen.queryByText("Grove of the God-Willow")).toBeNull();
});
