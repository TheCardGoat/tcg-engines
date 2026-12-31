// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vite-plus/test";
import { useCardStageTravel, type CardStageTravel } from "./use-card-stage-travel";

it("travels from the captured hand rectangle and completes cancellation only after returning", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const from = { left: 100, top: 600, width: 150, height: 210 };
  let finish: () => void = () => {};
  const cancel = vi.fn();
  const animate = vi.fn(
    (
      _frames: Keyframe[] | PropertyIndexedKeyframes | null,
      _options?: number | KeyframeAnimationOptions,
    ) => ({
      cancel,
      finished: new Promise<void>((resolve) => {
        finish = resolve;
      }),
    }),
  );
  const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "animate");
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    writable: true,
    value: animate,
  });
  const geometry = vi
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockReturnValue(new DOMRect(900, 300, 100, 140));
  function Stage({ travel }: { travel: CardStageTravel }) {
    const [node, setNode] = useState<HTMLDivElement | null>(null);
    useCardStageTravel(node, travel);
    return <div ref={setNode} />;
  }
  const returned = vi.fn();
  try {
    await act(async () => root.render(<Stage travel={{ from, onReturned: returned }} />));
    expect(animate.mock.calls[0]?.[0]).toEqual([
      { transform: "translate(-800px, 300px) scale(1.5, 1.5)" },
      { transform: "translate(0px, 0px) scale(1, 1)" },
    ]);
    await act(async () => finish());
    expect(returned).not.toHaveBeenCalled();
    await act(async () =>
      root.render(<Stage travel={{ from, returning: true, onReturned: returned }} />),
    );
    expect(returned).not.toHaveBeenCalled();
    await act(async () => finish());
    expect(returned).toHaveBeenCalledTimes(1);
    expect(cancel).toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount());
    geometry.mockRestore();
    if (original) Object.defineProperty(HTMLElement.prototype, "animate", original);
    else Reflect.deleteProperty(HTMLElement.prototype, "animate");
    host.remove();
  }
});
