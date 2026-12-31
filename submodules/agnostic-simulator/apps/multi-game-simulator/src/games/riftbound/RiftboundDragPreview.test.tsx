import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { CARD_PRESENTATION_LAYERS, createDragMotion } from "@tcg/simulator-ui";
import { RiftboundDragPreview } from "./RiftboundDragPreview";

afterEach(cleanup);

it("preserves the grabbed size and holds the drop pose until the native flight takes over", () => {
  const motion = createDragMotion<string>();
  let renders = 0;
  render(
    <RiftboundDragPreview motion={motion}>
      {(id) => {
        renders++;
        return <span>{id}</span>;
      }}
    </RiftboundDragPreview>,
  );
  act(() => motion.begin("rookie", { left: 320, top: 550, width: 161.28, height: 225.23 }));
  const ghost = document.querySelector<HTMLElement>('[data-riftbound-dragged-card="rookie"]')!;
  expect(Number(ghost.style.zIndex)).toBeGreaterThan(CARD_PRESENTATION_LAYERS.focus);
  expect(ghost.style.width).toBe("161.28px");
  expect(ghost.style.height).toBe("225.23px");
  const beforeMove = renders;
  act(() => {
    motion.move(4, -4);
    motion.move(80, -240);
  });
  expect(ghost.style.transform).toBe("translate3d(400px, 310px, 0)");
  expect(renders).toBe(beforeMove);
  act(() => motion.release());
  expect(document.querySelector('[data-riftbound-dragged-card="rookie"]')).toBe(ghost);
  expect(ghost.dataset.dragPhase).toBe("pending");
  expect(ghost.style.transform).toBe("translate3d(400px, 310px, 0)");
  act(() => motion.finish());
  expect(document.querySelector("[data-riftbound-dragged-card]")).toBeNull();
});
