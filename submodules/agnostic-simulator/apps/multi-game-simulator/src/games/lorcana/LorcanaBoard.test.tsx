import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { LorcanaCardDetails } from "./LorcanaBoard";
import { LorcanaPlayArea, squareBack } from "./LorcanaPlayArea";

// A character whose projected strength and lore differ from the printed values.
const boosted: SimulatorEntity = {
  id: "card-1",
  ownerId: "p1",
  kind: "character",
  title: "Ariel - Singing Mermaid",
  subtitle: "character",
  face: "public",
  states: ["ready"],
  traits: ["Hero"],
  stats: [
    { label: "Cost", value: "4" },
    { label: "Strength", value: "5" },
    { label: "Willpower", value: "3" },
    { label: "Lore", value: "4" },
    { label: "Damage", value: "1" },
  ],
  details: {
    rules: [
      { id: "0", kind: "ability", label: "Singer 7", text: "This character can sing songs." },
    ],
  },
};

afterEach(cleanup);

it("keeps a face-down target anonymous in both play-area layers while preserving the choice", () => {
  const activate = vi.fn();
  const hidden: SimulatorEntity = {
    ...boosted,
    face: "hidden",
    imageUrl: "private.webp",
    accessibilityDescription: "Drying, Singer 7",
    traits: ["Rush"],
    states: ["rested"],
  };
  const { container } = render(
    <MantineProvider>
      <LorcanaPlayArea
        cards={[hidden]}
        upper
        stateFor={() => ({ kind: "targetable" })}
        activate={activate}
      />
    </MantineProvider>,
  );
  expect(container.innerHTML).not.toMatch(/Ariel|card-1|private.webp|Damage|Drying|Rush|Singer/);
  expect(container.querySelector("img")?.src).toBe(squareBack);
  expect(screen.getByTitle("Exerted")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Hidden card" }));
  expect(activate).toHaveBeenCalledExactlyOnceWith(hidden);
});

it("shows the current projected stats beside the printed rules", () => {
  render(
    <MantineProvider>
      <LorcanaCardDetails entity={boosted} />
    </MantineProvider>,
  );
  for (const chip of ["Cost 4", "Strength 5", "Willpower 3", "Lore 4", "Damage 1"])
    expect(screen.getByText(chip)).toBeTruthy();
  expect(screen.getByText("This character can sing songs.")).toBeTruthy();
});

it("still prints the rules when a card reports no stats", () => {
  render(
    <MantineProvider>
      <LorcanaCardDetails
        entity={{
          ...boosted,
          stats: [],
          details: { rules: [{ id: "text", kind: "text", text: "Draw a card." }] },
        }}
      />
    </MantineProvider>,
  );
  expect(screen.queryByText(/Strength/)).toBeNull();
  expect(screen.getByText("Draw a card.")).toBeTruthy();
});
