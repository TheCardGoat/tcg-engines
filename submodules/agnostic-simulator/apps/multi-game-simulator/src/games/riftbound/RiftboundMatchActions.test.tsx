import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RiftboundMatchActions } from "./RiftboundMatchActions";
import userEvent from "@testing-library/user-event";
afterEach(cleanup);
it("cancels a concession without acting and commits one confirmed concession", () => {
  const concede = vi.fn();
  render(
    <MantineProvider env="test">
      <RiftboundMatchActions onDraw={vi.fn()} onConcede={concede} disabled={false} />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Concede" }));
  expect(concede).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Keep playing" }));
  expect(concede).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Concede" }));
  fireEvent.click(screen.getByRole("button", { name: "Concede game" }));
  expect(concede).toHaveBeenCalledTimes(1);
});

it("keeps modal keyboard input away from board shortcuts without preventing button activation", async () => {
  const shortcut = vi.fn();
  window.addEventListener("keydown", shortcut);
  const user = userEvent.setup();
  try {
    render(
      <MantineProvider env="test">
        <RiftboundMatchActions onDraw={vi.fn()} onConcede={vi.fn()} disabled={false} />
      </MantineProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Concede" }));
    screen.getByRole("button", { name: "Keep playing" }).focus();
    await user.keyboard("dr ");
    expect(shortcut).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog", { name: "Concede this game?" })).toBeNull();
  } finally {
    window.removeEventListener("keydown", shortcut);
  }
});
