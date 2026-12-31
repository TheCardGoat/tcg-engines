import type { ReactNode } from "react";
import { BoardTransferContacts } from "./transfer-contacts";
import { useResizeObserver } from "@mantine/hooks";
import type { RiftboundBoardInteraction } from "./automated-board-interactions";
import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import {
  createRiftboundClientMatchStateV1,
  reduceRiftboundClientMatchStateV1,
} from "@tcg/riftbound-tabletop";
import { RiftboundArena } from "./RiftboundArena";

vi.mock("@mantine/hooks", async (importOriginal) => {
  const hooks = await importOriginal<typeof import("@mantine/hooks")>();
  return { ...hooks, useResizeObserver: vi.fn(hooks.useResizeObserver) };
});
vi.mock("@tcg/simulator-presentation/tabletop", () => ({
  // Real Canvas mounts its fallback children even when WebGL is available.
  TabletopCanvas: ({ fallback }: { fallback: ReactNode }) => <canvas>{fallback}</canvas>,
}));
vi.mock("../../simulator/audio", () => ({ useSimulatorAudio: () => ({ playCue: vi.fn() }) }));
afterEach(cleanup);

it("shows hosted decision ownership independently of the turn", () => {
  const state = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: {}, owners: { p1: [], p2: [] } },
    {},
  );
  state.turn.actorId = "p2";
  const view = (decisionOwner: "p1" | "p2") => (
    <MantineProvider env="test">
      <RiftboundArena
        state={state}
        viewerId="p1"
        disabled
        readOnly
        dispatch={vi.fn()}
        decisionOwner={decisionOwner}
      />
    </MantineProvider>
  );
  const { rerender } = render(view("p1"));
  expect(screen.getByRole("img", { name: "Opponent’s turn" })).toBeTruthy();
  expect(screen.getByLabelText("Riftbound board").dataset.decisionOwner).toBe("local");
  rerender(view("p2"));
  expect(screen.getByRole("img", { name: "Opponent’s turn" })).toBeTruthy();
  expect(screen.getByLabelText("Riftbound board").dataset.decisionOwner).toBe("opponent");
});

it("gives recovery consent the manual turn action and releases its Space shortcut", async () => {
  const state = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: {}, owners: { p1: [], p2: [] } },
    {},
  );
  state.turn.actorId = "p1";
  const dispatch = vi.fn();
  const respond = vi.fn();
  const view = (request: boolean) => (
    <MantineProvider env="test">
      <RiftboundArena
        state={state}
        viewerId="p1"
        disabled={false}
        readOnly={false}
        dispatch={dispatch}
        recoveryPrompt={request && <button onClick={respond}>Approve recovery</button>}
      />
    </MantineProvider>
  );
  const { rerender } = render(view(false));
  expect(screen.getByRole("button", { name: "End turn" })).toBeTruthy();
  rerender(view(true));
  expect(screen.queryByRole("button", { name: "End turn" })).toBeNull();
  fireEvent.keyDown(window, { key: " " });
  expect(dispatch).not.toHaveBeenCalled();
  screen.getByRole("button", { name: "Approve recovery" }).focus();
  await userEvent.keyboard(" ");
  expect(respond).toHaveBeenCalledOnce();
  expect(dispatch).not.toHaveBeenCalled();
  rerender(view(false));
  expect(screen.getByRole("button", { name: "End turn" })).toBeTruthy();
  fireEvent.keyDown(window, { key: " " });
  expect(dispatch).toHaveBeenCalledOnce();
});

it("keeps arena inspection and its open marker menu across a hosted save, then closes on lock", async () => {
  const initial = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: { u: "unit" }, owners: { p1: ["u"], p2: [] } },
    { unit: { name: "Unit", cardType: "unit", domains: [], might: 4 } },
  );
  let state = reduceRiftboundClientMatchStateV1(initial, {
    type: "move_card",
    cardId: "u",
    zone: "discard",
    actorId: "p1",
    actionId: "setup",
    at: 0,
  });
  state = reduceRiftboundClientMatchStateV1(state, {
    type: "set_face",
    cardId: "u",
    face: "up",
    actorId: "p1",
    actionId: "reveal",
    at: 0,
  });
  const dispatch = vi.fn();
  const user = userEvent.setup();
  const view = (pending: boolean, locked = false) => (
    <MantineProvider env="test">
      <RiftboundArena
        state={state}
        viewerId="p1"
        disabled={pending || locked}
        pending={pending}
        readOnly={false}
        dispatch={dispatch}
      />
    </MantineProvider>
  );
  const { rerender } = render(view(false));
  fireEvent.keyDown(screen.getByRole("button", { name: "Unit" }), {
    key: "Enter",
    shiftKey: true,
  });
  await user.click(screen.getByRole("button", { name: "Markers & gear" }));
  expect(screen.getByRole("region", { name: "Unit" })).toBeTruthy();
  expect(screen.queryByRole("dialog", { name: "Unit" })).toBeNull();
  const clear = screen.getByRole<HTMLButtonElement>("button", { name: "Clear your turn markers" });
  rerender(view(true));
  expect(screen.getByRole("region", { name: "Unit" })).toBeTruthy();
  expect(screen.getByRole("dialog", { name: "Markers & gear" })).toBeTruthy();
  expect(clear.matches(":disabled")).toBe(true);
  await user.click(clear);
  expect(dispatch).not.toHaveBeenCalled();
  rerender(view(false));
  expect(clear.matches(":disabled")).toBe(false);
  await user.click(clear);
  expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: "clear_markers", scope: "turn" });
  rerender(view(false, true));
  expect(screen.queryByRole("region", { name: "Unit" })).toBeNull();
});

it("selects a native opening card by keyboard without enabling manual tabletop actions", async () => {
  const { createRiftboundDemo } = await import("./practice");
  const { projectRiftboundPractice } = await import("./practice-projection");
  const native = createRiftboundDemo(17);
  const state = projectRiftboundPractice(native);
  const dispatch = vi.fn();
  const toggle = vi.fn();
  render(
    <MantineProvider env="test">
      <RiftboundArena
        state={state}
        viewerId="p1"
        disabled
        readOnly
        dispatch={dispatch}
        openingSelection={{
          selectedIds: new Set([native.players.p1.hand[0]!]),
          enabled: true,
          onToggle: toggle,
        }}
      />
    </MantineProvider>,
  );
  const card = screen.getByRole("button", { name: "Replace Mountain Drake" });
  expect(card.getAttribute("aria-pressed")).toBe("true");
  fireEvent.keyDown(card, { key: "Enter" });
  expect(toggle).toHaveBeenCalledExactlyOnceWith(native.players.p1.hand[0]);
  expect(dispatch).not.toHaveBeenCalled();
  fireEvent.keyDown(card, { key: "Enter", shiftKey: true });
  expect(toggle).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("region", { name: "Mountain Drake" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Markers & gear" })).toBeNull();
  expect(dispatch).not.toHaveBeenCalled();
});

it("does not let mounted canvas fallback content release visible board contacts", async () => {
  const { RiftboundTestEngine } = await import("@tcg/riftbound-engine");
  const { projectRiftboundPractice } = await import("./practice-projection");
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-136-298" }] } });
  const unit = game.id("p1", "ogn-136-298");
  const contacts = { onReady: vi.fn(), onLand: vi.fn() };
  render(
    <MantineProvider env="test">
      <BoardTransferContacts.Provider value={contacts}>
        <RiftboundArena
          state={projectRiftboundPractice(game.state, "p1")}
          viewerId="p1"
          disabled
          readOnly
          dispatch={vi.fn()}
        />
      </BoardTransferContacts.Provider>
    </MantineProvider>,
  );
  expect(contacts.onReady).toHaveBeenCalled();
  expect(contacts.onReady.mock.calls.every(([ids]) => ids.includes(unit))).toBe(true);
  expect(contacts.onLand).not.toHaveBeenCalled();
});

it("positions the other battlefield before the showdown board is measured", async () => {
  const { ShowdownFixturePage } = await import("./ShowdownFixture.page");
  const view = render(
    <MantineProvider env="test">
      <ShowdownFixturePage />
    </MantineProvider>,
  );
  const field = view.container.querySelector<HTMLElement>(
    '.riftbound-arena-zone[data-zone="battlefieldTwo"]',
  );
  expect(field?.style.height).toBe("0px");
  expect(field?.style.top).toBe("0px");
});

it("keeps idle base and battlefield background clicks on the board", async () => {
  const { createTokenArtworkFixture } = await import("./fixtures/tokenArtworkFixture");
  const dispatch = vi.fn();
  const { container } = render(
    <MantineProvider env="test">
      <RiftboundArena
        state={createTokenArtworkFixture()}
        viewerId="p1"
        disabled
        readOnly
        dispatch={dispatch}
      />
    </MantineProvider>,
  );
  const backgrounds = container.querySelectorAll(".riftbound-arena-zone");
  expect(backgrounds.length).toBe(4);
  for (const background of backgrounds) {
    expect(background.querySelector("button")).toBeNull();
    fireEvent.click(background);
    expect(screen.queryByRole("dialog")).toBeNull();
  }
  expect(dispatch).not.toHaveBeenCalled();
});

it("highlights the showdown field in place as focus enters, switches fields, and leaves", async () => {
  const { createTokenArtworkFixture } = await import("./fixtures/tokenArtworkFixture");
  const state = createTokenArtworkFixture();
  const measure = vi
    .mocked(useResizeObserver)
    .mockReturnValue([() => {}, new DOMRect(0, 0, 1316, 955)]);
  const interaction: RiftboundBoardInteraction = {
    selectedIds: new Set(),
    candidateIds: new Set(),
    showdownUi: true,
    canDrag: () => false,
    canDrop: () => false,
    actionState: () => undefined,
    onCard: () => false,
    onZone: () => false,
    onDrop: () => false,
    onDragStart: () => {},
  };
  const board = (
    activeBattlefield?: RiftboundBoardInteraction["activeBattlefield"],
    hasDamage = true,
  ) => (
    <MantineProvider env="test">
      <RiftboundArena
        state={state}
        viewerId="p2"
        disabled
        readOnly
        dispatch={vi.fn()}
        boardInteraction={{
          ...interaction,
          activeBattlefield,
          combat: activeBattlefield
            ? {
                zone: `shared:${activeBattlefield}`,
                ...(hasDamage ? { yours: 4, theirs: 0 } : {}),
              }
            : undefined,
        }}
      />
    </MantineProvider>
  );
  try {
    const { container, rerender } = render(board());
    const bounds = () =>
      Array.from(
        container.querySelectorAll<HTMLElement>(".riftbound-board, .riftbound-arena-zone"),
        (node) => node.style.cssText,
      );
    const initial = bounds();
    expect(initial).toHaveLength(5);
    expect(
      parseFloat(container.querySelector<HTMLElement>(".riftbound-arena-zone")!.style.width),
    ).toBeGreaterThan(0);
    for (const field of ["play", "battlefieldTwo", undefined] as const) {
      rerender(board(field));
      expect(bounds()).toEqual(initial);
      const marked = container.querySelector(".riftbound-landscape-frame[data-active]");
      if (field) {
        const zone = container.querySelector<HTMLElement>(
          `[data-decision-zone="shared:${field}"]`,
        )!;
        expect(marked?.getAttribute("style")).toBe(zone.getAttribute("style"));
        expect(marked?.textContent).toContain("Showdown");
        expect(marked?.querySelector(".riftbound-landscape-state")).toBeNull();
        const activeField = container.querySelector(
          ".riftbound-field-information[data-combat-active]",
        );
        expect(
          activeField?.querySelector(
            ".riftbound-field-score-line[data-local] [data-combat-side=p2]",
          )?.textContent,
        ).toBe("4");
        expect(
          activeField?.querySelector(
            ".riftbound-field-score-line:not([data-local]) [data-combat-side=p1]",
          )?.textContent,
        ).toBe("0");
        expect(
          container.querySelectorAll(".riftbound-field-score-line [data-combat-side]"),
        ).toHaveLength(2);
        expect(
          activeField?.querySelector(".riftbound-combat-potential [data-combat-side=p2]")
            ?.textContent,
        ).toBe("4");
        expect(
          activeField?.querySelector(".riftbound-combat-potential [data-combat-side=p1]")
            ?.textContent,
        ).toBe("0");
      } else {
        expect(marked).toBeNull();
        expect(container.querySelector("[data-combat-side]")).toBeNull();
      }
    }
    rerender(board("play", false));
    expect(container.querySelector(".riftbound-landscape-frame[data-combat-active]")).toBeTruthy();
    expect(container.querySelector("[data-combat-side]")).toBeNull();
    expect(bounds()).toEqual(initial);
  } finally {
    measure.mockReset();
  }
});
