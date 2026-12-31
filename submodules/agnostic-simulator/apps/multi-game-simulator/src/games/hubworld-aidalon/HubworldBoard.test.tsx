// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createGame, projectGame, type GameView, type Move } from "@tcg/hubworld-aidalon-engine";
import { HubworldBoard } from "./HubworldBoard";

vi.mock("@tcg/simulator-presentation/tabletop", () => ({
  TabletopCanvas: () => <canvas />,
}));
afterEach(cleanup);

it.each(["pointer", "keyboard"] as const)(
  "ends a %s aim when the next effect decision reuses a target",
  (input) => {
    const view: GameView = {
      ...projectGame(createGame({ seed: 1 }), 0),
      phase: "ability",
      windowContext: {
        text: "Choose a target.",
        abilitySource: true,
        target: { seat: 0, slot: 2 },
      },
    };
    const target = (slot: number): Move => ({
      id: `effect:slot:${slot}`,
      kind: "effect",
      label: `Choose slot ${slot}`,
      targetSeat: 1,
      slot,
    });
    const board = (moves: Move[]) => (
      <HubworldBoard
        reducedMotion={false}
        view={view}
        viewer={0}
        moves={moves}
        selectedPlacements={[]}
        onPick={() => {}}
      />
    );
    const { container, rerender } = render(board([target(0), target(1)]));
    const link = () => container.querySelector(".hwa-effect-link");
    const slot = screen.getByRole("button", { name: "Player 2, Front archives, Empty" });
    const enter = () =>
      input === "pointer" ? fireEvent.pointerEnter(slot) : act(() => slot.focus());
    const leave = () =>
      input === "pointer" ? fireEvent.pointerLeave(slot) : act(() => slot.blur());

    expect(link()).toBeNull();
    enter();
    expect(link()).toBeTruthy();
    // The slot and its move ID stay legal, without an intervening leave or blur.
    rerender(board([target(0), target(3)]));
    expect(link()).toBeNull();
    leave();
    enter();
    expect(link()).toBeTruthy();
    // Resolving the effect also clears aim if a later ability offers the same slot.
    rerender(board([]));
    rerender(board([target(0), target(1)]));
    expect(link()).toBeNull();
    leave();
    enter();
    expect(link()).toBeTruthy();
    leave();
    expect(link()).toBeNull();
  },
);

it("only inspects public cards when reviewing the final board", () => {
  const view = projectGame(createGame({ seed: 1 }), 0);
  const [publicCard, privateCard] = view.players[0].council;
  view.players[0].grid[0] = { ...publicCard, forged: true };
  view.players[0].grid[1] = { ...privateCard, forged: false };
  const inspect = vi.fn();
  const pick = vi.fn();
  const board = (winner: GameView["winner"]) => (
    <HubworldBoard
      reducedMotion
      view={{ ...view, winner }}
      viewer={null}
      moves={[]}
      selectedPlacements={[]}
      onPick={pick}
      onInspect={inspect}
    />
  );
  const { rerender } = render(board(null));
  const front = () => screen.getByRole("button", { name: /Player 1, Front archives/ });
  expect(front().hasAttribute("disabled")).toBe(true);
  rerender(board(0));
  fireEvent.click(front());
  expect(inspect).toHaveBeenCalledWith(view.players[0].grid[0]);
  const hidden = screen.getByRole("button", { name: /Player 1, Front council, Unforged card/ });
  expect(hidden.hasAttribute("disabled")).toBe(true);
  expect(pick).not.toHaveBeenCalled();
});

it.each([0, 1] as const)(
  "reverses only the opposing rows and points each Council path toward its hand for viewer %i",
  (viewer) => {
    const opponent = viewer === 0 ? 1 : 0;
    const view = projectGame(createGame({ seed: 1 }), viewer);
    const secret = view.players[viewer].council[0];
    view.players[opponent].grid[8] = { ...secret, forged: false };
    const onPick = vi.fn();
    const board = (overview: boolean) => (
      <HubworldBoard
        view={view}
        viewer={viewer}
        mobile={{ overview, viewer, onPlay: vi.fn() }}
        reducedMotion
        selectedPlacements={[]}
        onPick={onPick}
      />
    );
    const { container, rerender } = render(board(false));
    const cells = () => container.querySelectorAll(".hwa-slot");
    expect(cells()).toHaveLength(9);
    expect(cells()[0].getAttribute("data-seat")).toBe(String(viewer));
    const order = () => Array.from(cells(), (cell) => Number(cell.getAttribute("data-index")));
    const expected = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    expect(order()).toEqual(expected);
    const tab = screen.getByRole("button", { name: "Opponent’s grid" });
    fireEvent.click(tab);
    expect(tab.getAttribute("aria-pressed")).toBe("true");
    const opposing = [6, 7, 8, 3, 4, 5, 0, 1, 2];
    expect(order()).toEqual(opposing);
    const arrows = () =>
      Array.from(container.querySelectorAll(".hwa-path-marker"), (marker) =>
        marker.getAttribute("data-direction"),
      );
    const up = [
      "up",
      "left",
      "up",
      "up",
      "up",
      "right",
      "up",
      "up",
      "up",
      "entry",
      "entry",
      "entry",
    ];
    const down = [
      "entry",
      "entry",
      "entry",
      "down",
      "down",
      "down",
      "down",
      "left",
      "down",
      "down",
      "down",
      "right",
    ];
    expect(arrows()).toEqual(up);
    expect(container.querySelectorAll(".hwa-path-marker")).toHaveLength(12);
    expect(cells()[2].querySelector("img")).toBeNull();
    expect(cells()[2].getAttribute("aria-label")).toContain("Unforged card");
    fireEvent.click(cells()[2]);
    expect(onPick).toHaveBeenCalledWith({ seat: opponent, slot: 8 }, cells()[2]);
    rerender(board(true));
    expect(order()).toEqual([...opposing, ...expected]);
    expect(arrows()).toEqual([...up, ...down]);
    expect(cells()[0].getAttribute("data-seat")).toBe(String(opponent));
    expect(cells()[9].getAttribute("data-seat")).toBe(String(viewer));
    expect(screen.queryByRole("button", { name: "Your grid" })).toBeNull();
    rerender(board(false));
    expect(
      screen.getByRole("button", { name: "Opponent’s grid" }).getAttribute("aria-pressed"),
    ).toBe("true");
    fireEvent.touchStart(cells()[1], { touches: [{ clientX: 40, clientY: 200 }] });
    fireEvent.touchEnd(cells()[1], { changedTouches: [{ clientX: 190, clientY: 210 }] });
    expect(cells()[0].getAttribute("data-seat")).toBe(String(viewer));
  },
);

it.each([false, true])(
  "keeps mobile Forge cost and status accessible (overview %s)",
  (overview) => {
    const view = projectGame(createGame({ seed: 1 }), 0);
    const card = view.players[0].council[0];
    view.players[0].grid[0] = { ...card, forged: false };
    const onPick = vi.fn();
    const { container } = render(
      <HubworldBoard
        view={view}
        viewer={0}
        moves={[{ id: "forge:" + card.id, kind: "forge", cardId: card.id, label: "Forge" }]}
        mobile={{ overview, viewer: 0, onPlay: vi.fn() }}
        reducedMotion
        selectedPlacements={[]}
        onPick={onPick}
      />,
    );
    const cell = screen.getByRole("button", { name: /Player 1, Front archives,/ });
    const cost = card.definition?.cost ?? 0;
    const badge = cell.querySelector('[data-badge="forge"]');
    expect(badge?.textContent).toBe(String(cost));
    expect(container.querySelectorAll(".hwa-pocket-unforged")).toHaveLength(1);
    const descriptions = cell
      .getAttribute("aria-describedby")
      ?.split(" ")
      .map((id) => document.getElementById(id)?.textContent);
    expect(descriptions).toContain("Unforged");
    expect(descriptions).toContain(`Forge · ${cost} ${cost === 1 ? "shard" : "shards"}`);
    fireEvent.click(cell);
    expect(onPick).toHaveBeenCalledWith({ seat: 0, slot: 0 }, cell);
  },
);

it.each([false, true])(
  "shows one compact action or target per mobile slot (overview %s)",
  (overview) => {
    const view = projectGame(createGame({ seed: 1 }), 0);
    const [source, neighbor] = view.players[0].council;
    view.players[0].grid[0] = { ...source, forged: true };
    view.players[0].grid[1] = { ...neighbor, forged: true };
    const onPick = vi.fn();
    const board = (
      moves: Move[],
      selectedPlacements: Parameters<typeof HubworldBoard>[0]["selectedPlacements"] = [],
    ) => (
      <HubworldBoard
        view={view}
        viewer={0}
        moves={moves}
        mobile={{ overview, viewer: 0, onPlay: vi.fn() }}
        reducedMotion
        selectedPlacements={selectedPlacements}
        onPick={onPick}
      />
    );
    const { container, rerender } = render(
      board([{ id: "collect", kind: "collect", cardId: source.id, label: "Collect" }]),
    );
    const cell = (slot: number) =>
      container.querySelector<HTMLButtonElement>(`.hwa-slot[data-seat="0"][data-index="${slot}"]`)!;
    const badge = (slot: number) => cell(slot).querySelector(".hwa-pocket-badge");
    expect(badge(0)?.getAttribute("data-badge")).toBe("collect");
    expect(cell(0).title).toBe("Collect");
    const shifts = [1, 3].map((slot) => ({
      id: "shift:0:" + slot,
      kind: "shift" as const,
      cardId: source.id,
      label: "Shift",
      from: 0,
      slot,
    }));
    rerender(board(shifts));
    expect(badge(0)?.getAttribute("data-badge")).toBe("shift");
    rerender(board(shifts, shifts));
    expect(badge(1)?.getAttribute("data-badge")).toBe("Swap");
    expect(badge(3)?.getAttribute("data-badge")).toBe("Move");
    expect(badge(3)?.querySelector("svg")?.style.transform).toBe("rotate(90deg)");
    const placements = [1, 3].map((slot) => ({
      id: "stage:" + slot,
      kind: "stage" as const,
      label: "Stage",
      slot,
    }));
    rerender(board(placements, placements));
    expect(badge(1)?.getAttribute("data-badge")).toBe("Replace");
    expect(badge(3)?.getAttribute("data-badge")).toBe("Place");
    rerender(
      board([
        {
          id: "effect:slot:0",
          kind: "effect",
          label: "Choose",
          targetSeat: 0,
          slot: 0,
          cardId: source.id,
        },
      ]),
    );
    expect(badge(0)?.getAttribute("data-badge")).toBe("Choose");
    expect(cell(0).querySelectorAll(".hwa-pocket-badge")).toHaveLength(1);
    expect(
      container.querySelector(
        ".hwa-pocket-grid .hwa-action-label, .hwa-pocket-grid .hwa-target-plus",
      ),
    ).toBeNull();
    fireEvent.click(cell(0));
    expect(onPick).toHaveBeenCalledWith({ seat: 0, slot: 0 }, cell(0));
  },
);

it("follows the defending grid through a delve and restores the previous tab", () => {
  const view = projectGame(createGame({ seed: 1 }), 0);
  const board = (delve: GameView["delve"], overview = false, moves: Move[] = []) => (
    <HubworldBoard
      view={{ ...view, delve }}
      viewer={0}
      moves={moves}
      mobile={{ overview, viewer: 0, onPlay: vi.fn() }}
      reducedMotion
      selectedPlacements={[]}
      onPick={vi.fn()}
    />
  );
  const { container, rerender } = render(board(null));
  const path = () =>
    Array.from(container.querySelectorAll("[data-delve-path] .hwa-slot"), (cell) =>
      cell.getAttribute("data-index"),
    );
  const current = () => container.querySelector('[aria-current="step"]');
  const delve = { attacker: 0, district: "network", row: 0 } as const;
  rerender(board(delve));
  expect(path()).toEqual(["8", "5", "2"]);
  expect(current()?.getAttribute("data-seat")).toBe("1");
  expect(current()?.getAttribute("data-index")).toBe("2");
  fireEvent.click(screen.getByRole("button", { name: "Your grid" }));
  expect(path()).toEqual([]);
  rerender(board({ ...delve, row: 1 }));
  expect(current()?.getAttribute("data-index")).toBe("5");
  rerender(
    board({ ...delve, row: 1 }, false, [
      { id: "pick", label: "Pick", kind: "effect", targetSeat: 0, slot: 2 },
    ]),
  );
  expect(container.querySelector("[data-visible-seat]")?.getAttribute("data-visible-seat")).toBe(
    "0",
  );
  rerender(board({ ...delve, row: 1 }));
  expect(current()?.getAttribute("data-index")).toBe("5");
  rerender(board({ ...delve, row: 2 }, true));
  expect(path()).toEqual(["8", "5", "2"]);
  expect(current()?.getAttribute("data-index")).toBe("8");
  rerender(board({ ...delve, row: 3 }));
  expect(current()?.getAttribute("data-motion-anchor")).toBe("1:network");
  expect(container.querySelector("[data-encounter]")).toBeNull();
  rerender(board(null));
  expect(path()).toEqual([]);
  expect(screen.getByRole("button", { name: "Your grid" }).getAttribute("aria-pressed")).toBe(
    "true",
  );
  fireEvent.click(screen.getByRole("button", { name: "Opponent’s grid" }));
  rerender(board({ attacker: 1, district: "archives", row: 0 }));
  expect(current()?.getAttribute("data-seat")).toBe("0");
  expect(path()).toEqual(["0", "3", "6"]);
  rerender(board({ attacker: 1, district: "archives", row: 3 }));
  expect(current()?.getAttribute("data-motion-anchor")).toBe("0:archives");
});
