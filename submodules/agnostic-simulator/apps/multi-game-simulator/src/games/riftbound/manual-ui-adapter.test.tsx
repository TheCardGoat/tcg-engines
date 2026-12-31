import { RiftboundEntityVisual } from "./RiftboundCardFace";
import { useState } from "react";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  projectManualTable,
  resolveManualPayload,
  readTabletopBatch,
  reduceRiftboundClientMatchStateV1,
  type RiftboundClientMatchActionInputV1,
} from "@tcg/riftbound-tabletop";
import { inspectedEntities, manualCardMenu } from "./manual-ui-adapter";
import { useManualInteractions } from "./manual-interactions";
import {
  createManualBrowserFixture,
  manualBrowserFixtures,
} from "./fixtures/manual-action-fixtures";
vi.mock("../../simulator/audio", () => ({ useSimulatorAudio: () => ({ playCue: vi.fn() }) }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const seed = () =>
  createManualBrowserFixture(manualBrowserFixtures.find((f) => f.id === "take_card_from_deck")!);

it("only maps the viewer's authorized inspection; hidden piles and other seats stay private", () => {
  const state = seed();
  const viewer = projectManualTable(state, "p1");
  const cards = inspectedEntities(viewer, "p1", "deck");
  expect(cards).toHaveLength(3);
  expect(cards.every((c) => c.face === "public" && c.imageUrl)).toBe(true);
  expect(inspectedEntities(projectManualTable(state, "p2"), "p2", "deck")).toEqual([]);
  expect(inspectedEntities(viewer, "p1", "runeDeck")).toEqual([]);
  const first = cards[0]!;
  viewer.cards[first.id]!.cardId = "hidden";
  expect(inspectedEntities(viewer, "p1", "deck").some((c) => c.id === first.id)).toBe(false);
});

function useMenu() {
  const [raw, setRaw] = useState(seed);
  const [selected, setSelected] = useState<string | null>(null);
  const state = projectManualTable(raw, "p1");
  const dispatch = (input: RiftboundClientMatchActionInputV1) =>
    setRaw((prior) =>
      reduceRiftboundClientMatchStateV1(prior, {
        ...(input.type === "tabletop"
          ? { ...input, ...readTabletopBatch(resolveManualPayload(prior, { ...input })) }
          : input),
        actorId: "p1",
        actionId: crypto.randomUUID(),
        at: 1,
      }),
    );
  const inspect = vi.fn();
  const ui = useManualInteractions({
    state,
    viewerId: "p1",
    disabled: false,
    selected,
    setSelected,
    inspect,
    recover: vi.fn(),
    dispatch,
  });
  return {
    state,
    ui,
    model: (id: string) => manualCardMenu({ state, id, viewerId: "p1", ui, dispatch, inspect }),
  };
}

it("routes the shared Draw action through the manual reducer and expires the inspected pile", () => {
  const { result } = renderHook(useMenu);
  const top = result.current.state.zoneOrder["p1:deck"]![0]!;
  const before = result.current.state.zoneOrder["p1:hand"]!.length;
  act(() => {
    const model = result.current.model(top);
    model.execute(model.actions.find((action) => action.id === "draw")!);
  });
  expect(result.current.state.zoneOrder["p1:hand"]).toHaveLength(before + 1);
  expect(inspectedEntities(result.current.state, "p1", "deck")).toEqual([]);
});

it("does not expose opponent actions or execute disabled private-zone control changes", () => {
  const { result } = renderHook(useMenu);
  expect(result.current.model("p2-unit").actions).toEqual([]);
  const model = result.current.model("p1-hand-unit");
  const action = model.actions
    .find((a) => a.id === "control")!
    .children!.find((a) => a.id === "control-p2")!;
  expect(action.availability.kind).toBe("disabled");
  act(() => model.execute(action));
  expect(result.current.state.cards["p1-hand-unit"]!.controllerId).not.toBe("p2");
});

it("shared annotation actions open the existing gesture wheel without mutating the card", () => {
  vi.stubGlobal("CSS", { ...CSS, escape: (value: string) => value });
  const { result } = renderHook(useMenu);
  const before = result.current.state.cards["p1-unit"];
  act(() => {
    const model = result.current.model("p1-unit");
    model.execute(
      model.actions.find((a) => a.id === "annotations")!.children!.find((a) => a.id === "labels")!,
    );
  });
  expect(result.current.state.cards["p1-unit"]).toEqual(before);
  expect(result.current.ui.mode).toBe("l");
});

import { MantineProvider } from "@mantine/core";
import { fireEvent, render, screen } from "@testing-library/react";
import { SimulatorEntityVisualProvider, PointerDragDropSurface } from "@tcg/simulator-ui";
import { RiftboundDeckPeek } from "./RiftboundDeckPeek";

it("suspends inspection commands during acknowledgement without losing the selected card", () => {
  const sent = vi.fn(),
    close = vi.fn();
  function Harness({ pending }: { pending: boolean }) {
    const { state, ui } = useMenu();
    return (
      <MantineProvider>
        <SimulatorEntityVisualProvider renderer={RiftboundEntityVisual}>
          <PointerDragDropSurface
            id="pending-test"
            decodeSource={(id) => id}
            renderOverlay={() => null}
          >
            <RiftboundDeckPeek
              state={state}
              viewerId="p1"
              dragging={false}
              disabled={pending}
              inspect={vi.fn()}
              ui={{ ...ui, send: sent, setPeekOpen: close }}
            />
          </PointerDragDropSurface>
        </SimulatorEntityVisualProvider>
      </MantineProvider>
    );
  }
  const { rerender } = render(<Harness pending={false} />);
  fireEvent.click(screen.getByLabelText("Looked-at Anivia, Primal"));
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "To hand" }).disabled).toBe(false);
  rerender(<Harness pending />);
  for (const name of ["Top", "Bottom", "Look at more", "To hand", "Inspection actions"]) {
    const button = screen.getByRole<HTMLButtonElement>("button", { name });
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
  }
  expect(sent).not.toHaveBeenCalled();
  expect(close).not.toHaveBeenCalled();
  expect(screen.getByText("1 selected")).toBeTruthy();
  rerender(<Harness pending={false} />);
  fireEvent.click(screen.getByRole("button", { name: "To hand" }));
  expect(sent).toHaveBeenCalledTimes(1);
  expect(close).toHaveBeenCalledWith(false);
});

it("executes a shared inspected-card context action before dismissing its browser", () => {
  const sent = vi.fn();
  function Harness() {
    const { state, ui } = useMenu();
    return (
      <MantineProvider>
        <SimulatorEntityVisualProvider renderer={RiftboundEntityVisual}>
          <PointerDragDropSurface id="test" decodeSource={(id) => id} renderOverlay={() => null}>
            <output data-testid="inspection-count">
              {Object.keys(state.manual?.inspections ?? {}).length}
            </output>
            <RiftboundDeckPeek
              state={state}
              viewerId="p1"
              ui={{
                ...ui,
                send: (...args) => {
                  sent(...args);
                  ui.send(...args);
                },
              }}
              dragging={false}
              inspect={vi.fn()}
            />
          </PointerDragDropSurface>
        </SimulatorEntityVisualProvider>
      </MantineProvider>
    );
  }
  render(<Harness />);
  fireEvent.contextMenu(screen.getByLabelText("Looked-at Anivia, Primal"));
  fireEvent.click(screen.getByRole("menuitem", { name: /^On top$/ }));
  expect(sent).toHaveBeenCalledWith([
    expect.objectContaining({
      kind: "extract",
      inspectionId: "fixture-look",
      zone: "deck",
      placement: "top",
    }),
  ]);
  expect(screen.getByTestId("inspection-count").textContent).toBe("0");
});
