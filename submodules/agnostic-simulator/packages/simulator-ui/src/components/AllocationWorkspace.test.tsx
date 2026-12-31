// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vite-plus/test";
import type { EntityAllocationInput } from "@tcg/protocol";
import { AllocationWorkspace } from "./InteractionResolutionPrompt";

it("transfers a fixed total within both recipients' limits and preserves optional empty allocations", () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  const onChange = vi.fn();
  const input: EntityAllocationInput = {
    kind: "entity-allocation",
    id: "points",
    text: { key: "Distribute points" },
    required: true,
    role: "target",
    entityKinds: ["card"],
    totalMin: 5,
    totalMax: 5,
    candidates: [
      {
        entity: { kind: "card", instanceId: "a" },
        text: { key: "Left" },
        min: 1,
        max: 4,
        enabled: true,
      },
      {
        entity: { kind: "card", instanceId: "b" },
        text: { key: "Right" },
        min: 2,
        max: 3,
        enabled: true,
      },
    ],
  };
  try {
    const render = (spec: EntityAllocationInput) =>
      act(() =>
        root.render(
          <AllocationWorkspace input={spec} value={{ a: 2, b: 3 }} onChange={onChange} />,
        ),
      );
    render(input);
    const divider = host.querySelector("input");
    expect(divider?.min).toBe("2");
    expect(divider?.max).toBe("3");
    expect(onChange).not.toHaveBeenCalled();
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(divider, "3");
      divider!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ a: 3, b: 2 });
    render({ ...input, allowEmpty: true });
    expect(host.querySelector("input[type=range]")).toBeNull();
    expect(host.querySelector('button[aria-label="Decrease allocation for Left"]')).toBeTruthy();
  } finally {
    act(() => root.unmount());
  }
});
