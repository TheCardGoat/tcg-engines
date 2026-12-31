// @vitest-environment jsdom
import { act, fireEvent, within } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, it } from "vite-plus/test";
import { GrandArchiveSimulatorProviders } from "./App";
import { clearGrandArchivePracticeSession } from "./practice-session";
import { GrandArchivePracticePage } from "./Practice.page";

it("hydrates practice setup and restores a saved game without rendering different initial screens", async () => {
  const view = (
    <GrandArchiveSimulatorProviders>
      <GrandArchivePracticePage />
    </GrandArchiveSimulatorProviders>
  );
  const container = document.createElement("div");
  const errors: unknown[] = [];
  const originalUrl = window.location.href;
  let root: ReturnType<typeof hydrateRoot> | undefined;
  async function hydratePractice() {
    await act(async () => {
      root = hydrateRoot(container, view, {
        onRecoverableError: (error) => errors.push(error),
      });
    });
    expect(errors).toEqual([]);
  }

  try {
    clearGrandArchivePracticeSession();
    container.innerHTML = renderToString(view);
    expect(container.textContent).toContain("Preparing game…");
    expect(container.textContent).not.toContain("You go");
    document.body.append(container);
    window.history.replaceState(null, "", "?mode=self");
    await hydratePractice();
    expect(container.textContent).toMatch(/You go (first|second)/);
    expect(container.textContent).toContain("Player 2");
    const page = within(container);
    fireEvent.click(page.getByRole("button", { name: "Confirm selection" }));
    expect(page.getByRole("button", { name: "Concede" })).toBeTruthy();

    await act(async () => root?.unmount());
    container.innerHTML = renderToString(view);
    expect(container.textContent).toContain("Preparing game…");
    await hydratePractice();
    expect(page.queryByRole("button", { name: "Confirm selection" })).toBeNull();
    expect(page.getByRole("button", { name: "Concede" })).toBeTruthy();
  } finally {
    await act(async () => root?.unmount());
    container.remove();
    clearGrandArchivePracticeSession();
    window.history.replaceState(null, "", originalUrl);
  }
});
