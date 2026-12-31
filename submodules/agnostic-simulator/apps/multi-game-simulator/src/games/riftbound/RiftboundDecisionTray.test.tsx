import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Prompt } from "@tcg/riftbound-engine";
import { RiftboundDecisionTray } from "./RiftboundDecisionTray";
import { RiftboundCardPreviewContext } from "./RiftboundCardInspection";

afterEach(cleanup);

it("opens the named source from a minimized tray and keeps the pending choice", () => {
  const source = { id: "source", cardId: "mundo" };
  const inspect = vi.fn();
  const prompt: Prompt = { type: "payEnergy", key: "energy", player: "p1" };
  render(
    <RiftboundCardPreviewContext.Provider value={(card) => (card === source ? inspect : undefined)}>
      <RiftboundDecisionTray
        prompt={prompt}
        title="Dr. Mundo, Expert"
        titleSource={source}
        inspection={false}
      >
        <input aria-label="Energy" defaultValue="2" />
      </RiftboundDecisionTray>
    </RiftboundCardPreviewContext.Provider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Minimize decision" }));
  fireEvent.click(screen.getByRole("button", { name: "Preview Dr. Mundo, Expert" }));
  expect(inspect).toHaveBeenCalledOnce();
  expect(screen.queryByRole("textbox")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Restore decision" }));
  expect(screen.getByDisplayValue("2")).toBeTruthy();
});

it("retains an unfinished choice while docking, minimizing and restoring, and opens the next decision", () => {
  const prompt: Prompt = { type: "payEnergy", key: "energy", player: "p1" };
  function tray(decision: Prompt) {
    return (
      <RiftboundDecisionTray prompt={decision} title="Choose payment" inspection={false}>
        <input type="number" aria-label="Energy" defaultValue="0" />
      </RiftboundDecisionTray>
    );
  }
  const { rerender } = render(tray(prompt));
  fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "2" } });
  fireEvent.click(screen.getByRole("button", { name: "Move decision to top" }));
  fireEvent.click(screen.getByRole("button", { name: "Minimize decision" }));
  expect(screen.queryByRole("spinbutton")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Move decision to bottom" }));
  fireEvent.click(screen.getByRole("button", { name: "Restore decision" }));
  expect(screen.getByDisplayValue("2")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Minimize decision" }));
  rerender(tray({ type: "payPower", key: "power", player: "p1" }));
  expect(screen.getByRole("spinbutton")).toBeTruthy();
});
