// @vitest-environment jsdom
import { act, createRef } from "react";
import { createRoot } from "react-dom/client";
import { pointerWithin } from "@dnd-kit/core";
import { expect, it, vi } from "vite-plus/test";
import { PointerDragDropSurface } from "./PointerDragDropSurface";
import { PointerDraggable } from "./PointerDraggable";
import { PointerDroppable } from "./PointerDroppable";

it.each([
  { x: 85, expected: "second" },
  { x: 150, expected: null },
])("checks finger release at $x before committing the last hover", ({ x, expected }) => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const drop = vi.fn(() => ({ kind: "accepted" as const }));
  try {
    act(() =>
      root.render(
        <PointerDragDropSurface
          id="touch-release"
          resolveTouchRelease
          collisionDetection={pointerWithin}
          decodeSource={(id) => id}
          renderOverlay={() => null}
          onDragEnd={drop}
        >
          <PointerDraggable id="card" data-testid="source">
            Card
          </PointerDraggable>
          <PointerDroppable id="first" data-testid="first">
            First
          </PointerDroppable>
          <PointerDroppable id="second" data-testid="second">
            Second
          </PointerDroppable>
        </PointerDragDropSurface>,
      ),
    );
    const source = container.querySelector('[data-testid="source"]')!;
    const first = container.querySelector('[data-testid="first"]')!;
    const second = container.querySelector('[data-testid="second"]')!;
    [source, first, second].forEach((el, index) => {
      el.getBoundingClientRect = () => new DOMRect(index * 40, 0, 40, 40);
    });
    const touch = (type: string, clientX: number) => {
      const point: Touch = {
        target: source,
        identifier: 1,
        clientX,
        clientY: 10,
        pageX: clientX,
        pageY: 10,
        screenX: clientX,
        screenY: 10,
        force: 1,
        radiusX: 1,
        radiusY: 1,
        rotationAngle: 0,
      };
      source.dispatchEvent(
        new TouchEvent(type, {
          bubbles: true,
          cancelable: true,
          touches: type === "touchend" ? [] : [point],
          changedTouches: [point],
        }),
      );
    };
    act(() => touch("touchstart", 10));
    act(() => touch("touchmove", 20));
    act(() => touch("touchmove", 50));
    expect(first.hasAttribute("data-drop-over")).toBe(true);
    // No hover frame between the last reported point and lifting the finger.
    act(() => touch("touchend", x));
    expect(drop).toHaveBeenCalledExactlyOnceWith(
      "card",
      expected,
      expect.objectContaining({
        over: expected ? expect.objectContaining({ id: expected }) : null,
      }),
    );
  } finally {
    act(() => root.unmount());
    container.remove();
  }
});

it("cancels an active mouse sensor on an authoritative update without replacing the focused board", () => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const cancelled = vi.fn();
  const focus = createRef<HTMLButtonElement>();
  const board = (version: number) => (
    <PointerDragDropSurface
      id="cancel-test"
      cancelKey={version}
      decodeSource={(id) => id}
      renderOverlay={(id) => <span>{id}</span>}
      onDragCancel={cancelled}
    >
      <button ref={focus}>Pass</button>
      <PointerDraggable id="card" data-testid="draggable">
        <button>Card</button>
      </PointerDraggable>
    </PointerDragDropSurface>
  );
  try {
    act(() => root.render(board(1)));
    const original = focus.current;
    const card = container.querySelector('[data-testid="draggable"]')!;
    act(() => {
      card.dispatchEvent(
        new MouseEvent("mousedown", { bubbles: true, button: 0, clientX: 5, clientY: 5 }),
      );
    });
    act(() => {
      document.dispatchEvent(
        new MouseEvent("mousemove", { bubbles: true, clientX: 30, clientY: 30 }),
      );
    });
    expect(card.getAttribute("data-dragging")).toBe("true");
    original!.focus();
    act(() => root.render(board(2)));
    expect(cancelled).toHaveBeenCalledTimes(1);
    expect(card.getAttribute("data-dragging")).toBeNull();
    expect(focus.current).toBe(original);
    expect(document.activeElement).toBe(original);
  } finally {
    act(() => root.unmount());
    container.remove();
  }
});
