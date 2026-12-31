// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { CinematicBench } from "./CinematicBench";

// Changing a catalog key must not change the setup or outcome of a recipe.
vi.mock("./cinematic-recipes", async (importOriginal) => {
  const recipes = await importOriginal<typeof import("./cinematic-recipes")>();
  return {
    ...recipes,
    CINEMATIC_RECIPES: recipes.CINEMATIC_RECIPES.map((recipe, index) => ({
      ...recipe,
      id: String(index),
    })),
  };
});

afterEach(cleanup);

test("only the attachment fixture shows a host when recipe IDs change", () => {
  const { container } = render(<CinematicBench speed="off" reduced={false} muted />);
  const host = () => container.querySelector('[data-sim-entity-id="cinematic-host"]');
  fireEvent.click(screen.getByText("Attach underneath"));
  expect(host()).toBeTruthy();
  fireEvent.click(screen.getByText("Card transfer"));
  expect(host()).toBeNull();
});

test("settings changes restore the selected recipe's starting face", () => {
  const { container, rerender } = render(<CinematicBench speed="off" reduced={false} muted />);
  fireEvent.click(screen.getByText("Draw and reveal"));
  rerender(<CinematicBench speed="off" reduced={false} muted={false} />);
  const card = container.querySelector('[data-sim-entity-id="cinematic-source"]');
  expect(card?.getAttribute("data-face")).toBe("hidden");
});

test("renamed recipes keep their starting face and final appearance", async () => {
  const { container } = render(<CinematicBench speed="off" reduced={false} muted />);
  const source = () =>
    container.querySelector<HTMLElement>('[data-sim-entity-id="cinematic-source"]');
  fireEvent.click(screen.getByText("Draw and reveal"));
  expect(source()?.dataset.face).toBe("hidden");
  fireEvent.click(screen.getByText("Change appearance"));
  expect(source()?.dataset.face).toBe("public");
  expect(source()?.dataset.enhanced).toBe("false");
  fireEvent.click(screen.getByTestId("motion-play"));
  await waitFor(() => expect(source()?.dataset.enhanced).toBe("true"));
});
