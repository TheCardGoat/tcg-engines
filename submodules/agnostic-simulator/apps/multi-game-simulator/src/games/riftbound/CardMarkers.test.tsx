import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { createRiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { CardMarkers } from "./CardMarkers";

afterEach(cleanup);
it("explains a keyword badge on hover", async () => {
  const state = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: { u: "unit" }, owners: { p1: ["u"], p2: [] } },
    {
      unit: {
        name: "Unit",
        cardType: "unit",
        domains: [],
        might: 2,
        rulesText: "[Ganking] (I can move between battlefields.)",
      },
    },
  );
  const card = state.cards.u!;
  card.zone = "play";
  card.face = "up";
  render(
    <MantineProvider>
      <CardMarkers card={card} state={state} />
    </MantineProvider>,
  );
  fireEvent.mouseEnter(screen.getByLabelText("Ganking"));
  const tooltip = await screen.findByRole("tooltip");
  expect(tooltip.textContent).toContain("Ganking");
  expect(tooltip.textContent).not.toContain("printed or attached");
  expect(tooltip.textContent).toContain("I can move between battlefields.");
});
