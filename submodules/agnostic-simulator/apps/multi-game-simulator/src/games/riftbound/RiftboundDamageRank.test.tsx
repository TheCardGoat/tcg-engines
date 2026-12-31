import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { RiftboundDamageRank } from "./RiftboundDamageRank";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const positions = new Map([
  ["one", 1],
  ["two", 2],
  ["three", 3],
]);
function board(disabled = false, pickState?: "pending" | "picked" | "auto") {
  const move = vi.fn();
  const draw = (pending: boolean) => (
    <MantineProvider>
      <div className="riftbound-arena-targets">
        <div data-damage-order-unit="two" data-damage-order-field="field1">
          <button>Inspect card</button>
          <RiftboundDamageRank
            id="two"
            label="Buffed Caitlyn"
            positions={positions}
            pickState={pickState}
            moveToPosition={move}
            disabled={pending}
          />
        </div>
        <div data-damage-order-unit="three" data-damage-order-field="field1">
          <button>Other card</button>
        </div>
        <div data-damage-order-unit="one" data-damage-order-field="field2">
          <button>Other battlefield</button>
        </div>
        <button>Fixed card</button>
      </div>
      <div className="riftbound-arena-targets">
        <div data-damage-order-unit="one" data-damage-order-field="field1">
          <button>Other arena</button>
        </div>
      </div>
    </MantineProvider>
  );
  const { rerender } = render(draw(disabled));
  const handle = screen.getByRole("button", {
    name: /^Change damage position for Buffed Caitlyn,/,
  });
  handle.setPointerCapture = vi.fn();
  vi.spyOn(handle, "getBoundingClientRect").mockReturnValue(new DOMRect(120, 160, 30, 30));
  vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(1024);
  vi.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(768);
  return { move, handle, disable: () => rerender(draw(true)) };
}

it("distinguishes a projected position and allows explicitly accepting it", async () => {
  const { handle, move } = board(false, "pending");
  expect(handle.getAttribute("aria-label")).toContain("unassigned");
  const user = userEvent.setup();
  await user.click(handle);
  const option = screen.getByRole("button", { name: "Move to position 2", pressed: false });
  expect(option.hasAttribute("data-provisional")).toBe(true);
  await user.click(option);
  expect(move.mock.calls).toEqual([["two", 2]]);
});

it("labels the last automatic rank", () => {
  const { handle } = board(false, "auto");
  expect(handle.getAttribute("aria-label")).toContain("position 2 of 3, assigned automatically");
});

it("opens the rank palette, chooses a destination and restores keyboard focus", async () => {
  const { handle, move } = board();
  const user = userEvent.setup();
  handle.focus();
  await user.keyboard("{Enter}");
  const picker = within(screen.getByRole("group", { name: "Damage position for Buffed Caitlyn" }));
  expect(picker.getByRole("button", { name: "Move to position 2", pressed: true })).toBeTruthy();
  expect(picker.getAllByRole("button")).toHaveLength(3);
  await user.click(picker.getByRole("button", { name: "Move to position 1" }));
  expect(move.mock.calls).toEqual([["two", 1]]);
  expect(screen.queryByRole("group")).toBeNull();
  expect(document.activeElement).toBe(handle);

  await user.keyboard(" ");
  const same = screen.getByRole("button", { name: "Move to position 2" });
  same.focus();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("group")).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(handle));
  expect(move).toHaveBeenCalledTimes(1);
});

it("reorders with arrow keys and disables an open picker during submission", async () => {
  const { handle, move, disable } = board();
  const user = userEvent.setup();
  handle.focus();
  await user.keyboard("{ArrowRight}{ArrowUp}");
  expect(move.mock.calls).toEqual([
    ["two", 3],
    ["two", 1],
  ]);
  await user.click(handle);
  expect(screen.getByRole("group")).toBeTruthy();
  disable();
  expect(screen.queryByRole("group")).toBeNull();
  expect(handle.hasAttribute("disabled")).toBe(true);
  fireEvent.keyDown(handle, { key: "ArrowLeft" });
  expect(move).toHaveBeenCalledTimes(2);
});

function pointer(type: string, target: Element, x: number, device: string) {
  const event = new MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: 10 });
  Object.assign(event, { pointerId: 1, pointerType: device, isPrimary: true });
  fireEvent(target, event);
}
it.each(["mouse", "touch"])(
  "drags from the physical rank onto an eligible card via %s only",
  (device) => {
    const { handle, move } = board();
    const hit = vi.fn();
    const original = Object.getOwnPropertyDescriptor(document, "elementFromPoint");
    document.elementFromPoint = hit;
    try {
      for (const name of ["Other card", "Fixed card", "Other battlefield", "Other arena"]) {
        const target = screen.getByRole("button", { name });
        hit.mockReturnValue(target);
        pointer("pointerdown", handle, 5, device);
        pointer("pointermove", handle, 40, device);
        expect(handle.dataset.rankDragging).toBe("true");
        if (name === "Other card") expect(target.parentElement?.dataset.rankDrop).toBe("true");
        pointer("pointerup", handle, 40, device);
        fireEvent.click(handle, { detail: 1 });
        expect(target.parentElement?.dataset.rankDrop).toBeUndefined();
        expect(handle.dataset.rankDragging).toBeUndefined();
        expect(screen.queryByRole("group")).toBeNull();
      }
      hit.mockReturnValue(screen.getByRole("button", { name: "Other card" }));
      pointer("pointerdown", handle, 5, device);
      pointer("pointermove", handle, 40, device);
      pointer("pointercancel", handle, 40, device);
      pointer("pointerup", handle, 40, device);
      pointer("pointerdown", handle, 5, device);
      pointer("pointermove", handle, 40, device);
      fireEvent.keyDown(handle, { key: "Escape" });
      pointer("pointerup", handle, 40, device);
      fireEvent.click(handle, { detail: 1 });
      expect(screen.queryByRole("group")).toBeNull();
      expect(move.mock.calls).toEqual([["two", 3]]);
    } finally {
      if (original) Object.defineProperty(document, "elementFromPoint", original);
      else Reflect.deleteProperty(document, "elementFromPoint");
    }
  },
);
