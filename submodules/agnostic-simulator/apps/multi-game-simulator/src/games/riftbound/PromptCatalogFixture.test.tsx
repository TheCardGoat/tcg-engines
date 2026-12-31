import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PromptCatalogFixturePage } from "./PromptCatalogFixture.page";
import { RiftboundRecoveryPrompt, recoveryChoices } from "./RiftboundRecoveryPrompt";

beforeEach(() => window.history.replaceState(null, "", "?fixture=prompts"));
afterEach(cleanup);

it("filters native, staged and manual decisions and preserves playable links", () => {
  render(<PromptCatalogFixturePage />);
  const search = screen.getByRole("searchbox");
  fireEvent.change(search, { target: { value: "Trifarian Captain" } });
  expect(screen.getByRole("link").getAttribute("href")).toBe(
    "?fixture=scenes&scene=captain-inspect",
  );
  fireEvent.change(search, { target: { value: "no-such-fixture" } });
  expect(screen.getByRole("status").textContent).toMatch(/No matching/);
});

it.each(["forward", "last_move", "turn_start"] as const)(
  "explains the %s request and keeps consent with its recipient",
  (scope) => {
    const respond = vi.fn();
    const props = { senderId: "p1", viewerId: "p2", scope, onRespond: respond };
    const ui = render(<RiftboundRecoveryPrompt {...props} />);
    expect(screen.getByRole("status").textContent).toContain(recoveryChoices[scope].prompt());
    fireEvent.click(screen.getByRole("button", { name: recoveryChoices[scope].action() }));
    expect(respond).toHaveBeenLastCalledWith("approve");
    fireEvent.click(screen.getByRole("button", { name: "Keep playing" }));
    expect(respond).toHaveBeenLastCalledWith("decline");
    ui.rerender(<RiftboundRecoveryPrompt {...props} viewerId="p1" />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Cancel request" }));
    expect(respond).toHaveBeenLastCalledWith("cancel");
  },
);
