// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  PendingResolutionCards,
  RESOLUTION_EXIT_MS,
  type PendingResolutionCard,
} from "./PendingResolutionCards";
import { CardPresentationPlane, CARD_PRESENTATION_LAYERS } from "./CardPresentationPlane";

function card(id: string): PendingResolutionCard {
  return {
    anchorId: `resolution:${id}`,
    label: "Resolving",
    entity: {
      id,
      title: id,
      subtitle: "",
      kind: "card",
      ownerId: "p1",
      face: "public",
      states: [],
      stats: [],
      traits: [],
    },
  };
}
let root: Root;
let container: HTMLDivElement | undefined;
const render = async (
  current: PendingResolutionCard | null,
  retained: PendingResolutionCard[] = [],
  onInspect?: (entity: import("@tcg/simulator-contract").SimulatorEntity) => void,
  effectsPending = false,
  movable = false,
  queued?: PendingResolutionCard[],
) => {
  if (!container) {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  }
  await act(async () =>
    root.render(
      <CardPresentationPlane>
        <PendingResolutionCards
          current={current}
          queued={queued}
          movable={movable}
          effectsPending={effectsPending}
          retained={retained}
          elevated
          onInspect={onInspect}
        />
      </CardPresentationPlane>,
    ),
  );
};
afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  container = undefined;
  vi.useRealTimers();
});
describe("pending card presentation", () => {
  it("only activates the current public card for inspection", async () => {
    const inspect = vi.fn();
    const a = card("A");
    await render(a, [card("Retained")], inspect);
    const button = container!.querySelector<HTMLButtonElement>('button[aria-label="Inspect A"]')!;
    expect(button).not.toBeNull();
    expect(container!.querySelector('button[aria-label="Inspect Retained"]')).toBeNull();
    button.focus();
    expect(document.activeElement).toBe(button);
    await act(async () => button.click());
    expect(inspect).toHaveBeenCalledWith(a.entity);
    await render(null, [], inspect);
    expect(container!.querySelector('button[aria-label^="Inspect"]')).toBeNull();
    await render({ ...a, entity: { ...a.entity, face: "hidden" } }, [], inspect);
    expect(container!.querySelector('button[aria-label^="Inspect"]')).toBeNull();
  });

  it("keeps a dragged card in place when its draft anchor becomes public, then resets the next spell", async () => {
    const inspect = vi.fn();
    const draft = { ...card("A"), anchorId: "draft:A" };
    await render(draft, [], inspect, false, true);
    const stage = container!.querySelector<HTMLElement>('[data-testid="pending-resolution-card"]')!;
    const button = container!.querySelector<HTMLButtonElement>("[data-resolution-drag-handle]")!;
    Object.defineProperty(button, "setPointerCapture", { value: vi.fn() });
    Object.defineProperty(button, "releasePointerCapture", { value: vi.fn() });
    vi.spyOn(stage, "getBoundingClientRect").mockReturnValue(new DOMRect(600, 100, 150, 210));
    const pointer = async (type: string, x: number, y: number, buttons: number) => {
      await act(async () =>
        button.dispatchEvent(
          new MouseEvent(type, {
            bubbles: true,
            clientX: x,
            clientY: y,
            button: 0,
            buttons,
          }),
        ),
      );
    };
    await pointer("pointerdown", 650, 150, 1);
    await pointer("pointermove", 450, 210, 1);
    await pointer("pointerup", 450, 210, 0);
    await act(async () => button.click());
    expect(inspect).not.toHaveBeenCalled();
    expect(stage.style.translate).toBe("-200px 42px");
    await render(card("A"), [], inspect, false, true);
    expect(container!.querySelector('[data-testid="pending-resolution-card"]')).toBe(stage);
    expect(stage.style.translate).toBe("-200px 42px");
    expect(stage.querySelector('[data-sim-anchor-id="resolution:A"]')).not.toBeNull();
    await render(card("B"), [], inspect, false, true);
    expect(
      container!.querySelector<HTMLElement>('[data-testid="pending-resolution-card"]')!.style
        .translate,
    ).toBe("");
  });

  it("fades once after resolution and does not revive a stale card", async () => {
    vi.useFakeTimers();
    const a = card("A");
    await render(a);
    await render(null);
    expect(container?.querySelector('[data-resolution-phase="exiting"]')).not.toBeNull();
    await act(async () => vi.advanceTimersByTime(RESOLUTION_EXIT_MS));
    expect(container?.querySelector('[data-testid="pending-resolution-card"]')).toBeNull();
    await render(null, [card("B")]);
    expect(container?.querySelector('[data-testid="pending-resolution-card"]')).toBeNull();
  });
  it("holds the public spell through effects, then exits only after settlement", async () => {
    vi.useFakeTimers();
    await render(card("Mobilize"));
    await render(null, [], undefined, true);
    await act(async () => vi.advanceTimersByTime(2000));
    expect(container?.querySelector('[data-resolution-phase="pending"]')).not.toBeNull();
    expect(container?.querySelector('[data-resolution-phase="exiting"]')).toBeNull();
    await render(null);
    expect(container?.querySelector('[data-resolution-phase="exiting"]')).not.toBeNull();
    await act(async () => vi.advanceTimersByTime(RESOLUTION_EXIT_MS));
    expect(container?.querySelector('[data-testid="pending-resolution-card"]')).toBeNull();
  });
  it("keeps outgoing anchors without duplicating the visible card", async () => {
    const a = card("A"),
      b = card("B");
    await render(b, [a, b, a]);
    expect(container?.querySelectorAll("[data-sim-anchor-id]")).toHaveLength(2);
    expect(
      container?.querySelector('[data-resolution-phase="anchor"]')?.getAttribute("aria-hidden"),
    ).toBe("true");
    expect(
      container?.querySelector('[data-resolution-phase="pending"]')?.getAttribute("data-entity-id"),
    ).toBe("B");
  });
  it("cancels an old exit when another card takes the focus plane", async () => {
    vi.useFakeTimers();
    await render(card("A"));
    await render(null);
    await render(card("B"));
    await act(async () => vi.advanceTimersByTime(RESOLUTION_EXIT_MS));
    expect(
      container?.querySelector('[data-resolution-phase="pending"]')?.getAttribute("data-entity-id"),
    ).toBe("B");
    expect(container?.querySelector('[data-entity-id="A"]')).toBeNull();
  });
  it("keeps each card's side through retained anchors and the exit fade", async () => {
    vi.useFakeTimers();
    const local: PendingResolutionCard = { ...card("Local"), side: "left" };
    const rival: PendingResolutionCard = { ...card("Rival"), side: "right" };
    await render(rival, [local]);
    expect(
      container?.querySelector('[data-entity-id="Rival"]')?.getAttribute("data-resolution-side"),
    ).toBe("right");
    expect(
      container?.querySelector('[data-entity-id="Local"]')?.getAttribute("data-resolution-side"),
    ).toBe("left");
    await render(null, [local]);
    expect(
      container
        ?.querySelector('[data-resolution-phase="exiting"]')
        ?.getAttribute("data-resolution-side"),
    ).toBe("right");
    await act(async () => vi.advanceTimersByTime(RESOLUTION_EXIT_MS));
    expect(container?.querySelector('[data-entity-id="Rival"]')).toBeNull();
    expect(
      container?.querySelector('[data-entity-id="Local"]')?.getAttribute("data-resolution-side"),
    ).toBe("left");
  });
  it.each(["demoted", "resolved", "preview"] as const)(
    "shows the correct exit when the front card is %s",
    async (transition) => {
      vi.useFakeTimers();
      const front = { ...card("Front"), ephemeral: transition === "preview" };
      const next = card("Next");
      const stage = (current: PendingResolutionCard, queued: PendingResolutionCard[]) =>
        render(current, [], undefined, false, false, queued);

      await stage(front, [next]);
      await stage(next, transition === "demoted" ? [front] : []);
      const outgoing = () => container!.querySelector('[data-entity-id="Front"]');
      expect(outgoing()?.getAttribute("data-resolution-phase")).toBe(
        transition === "demoted" ? "pending" : transition === "resolved" ? "exiting" : undefined,
      );
      await act(async () => vi.advanceTimersByTime(RESOLUTION_EXIT_MS));
      expect(!!outgoing()).toBe(transition === "demoted");
    },
  );

  it("uses a pointer-transparent focus plane above moving cards", async () => {
    await render(card("A"));
    const plane = container?.querySelector<HTMLElement>('[data-card-presentation-layer="focus"]');
    expect(plane?.style.pointerEvents).toBe("none");
    expect(Number(plane?.style.zIndex)).toBeGreaterThan(CARD_PRESENTATION_LAYERS.motion);
  });
  it("escapes an isolated board while retaining its screen coordinates", async () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(30, 40, 600, 400),
    );
    await render(null);
    await act(async () => root.render(<CardPresentationPlane portal data-testid="portal-plane" />));
    const plane = document.querySelector<HTMLElement>('[data-testid="portal-plane"]');
    expect(plane?.parentElement).toBe(document.body);
    expect(plane?.style.position).toBe("fixed");
    expect(plane?.style.left).toBe("30px");
    expect(plane?.style.top).toBe("40px");
    expect(plane?.style.width).toBe("600px");
    expect(plane?.style.height).toBe("400px");
    vi.restoreAllMocks();
  });
});
