import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  applyAction,
  applyPriorityActions,
  paymentActionDrafts,
  suggestedActions,
  RiftboundTestEngine,
  runeBoard,
  testRunes,
  type Action,
} from "@tcg/riftbound-engine";
import { useAutomatedBoard } from "./use-automated-board";
import { PASS_TIMER_EXTENSION_SECONDS, PASS_TIMER_SECONDS } from "./use-auto-pass-timer";
import { createDecisionScene } from "./DecisionScenesFixture.page";

beforeEach(() => {
  vi.stubGlobal("Worker", undefined);
  vi.stubGlobal("CSS", { escape: (value: string) => value });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("includes Play and hold in the funded play, with no separate setting command", async () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-083-298"], board: runeBoard(4, ["mind"]) },
  });
  const state = game.state;
  const onAction = vi.fn(() => true);
  const onPayment = vi.fn((commands: readonly Action[]) => {
    const result = applyPriorityActions(state, "p1", commands);
    expect(result.ok).toBe(true);
    expect(result.state.chain).toHaveLength(1);
    expect(result.state.priorityPreferences?.p1?.holdNext).toBe(true);
    return result.ok;
  });
  function Board() {
    const board = useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction,
      onPayment,
    });
    return (
      <>
        {board.controls}
        <button onClick={() => board.interaction.playAndHold?.run(state.players.p1.hand[0]!)}>
          Play spell and hold
        </button>
      </>
    );
  }
  render(
    <MantineProvider env="test">
      <Board />
    </MantineProvider>,
  );
  expect(screen.queryByRole("checkbox", { name: "Play and hold" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Play spell and hold" }));
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
  expect(onPayment.mock.calls[0]![0].at(-1)).toMatchObject({ type: "play", holdPriority: true });
  expect(onAction).not.toHaveBeenCalled();
  expect(screen.queryByRole("checkbox", { name: "Play and hold" })).toBeNull();
});

it("allows a hold while waiting without enabling game actions", () => {
  const game = new RiftboundTestEngine();
  game.playerOne.endTurn();
  const onAction = vi.fn(() => true);
  function Board() {
    const board = useAutomatedBoard({
      state: game.state,
      disabled: true,
      priorityDisabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction,
      onPayment: vi.fn(() => true),
    });
    return board.controls;
  }
  render(
    <MantineProvider env="test">
      <Board />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Hold next priority window" }));
  expect(onAction).toHaveBeenCalledExactlyOnceWith({ type: "setPriority", holdNext: true });
  expect(screen.queryByRole("button", { name: "End turn" })).toBeNull();
});

it("resolves a native triggered-ability target on the board with one click", async () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-136-298"], board: [{ cardId: "ogn-219-298" }, ...runeBoard(3, ["body"])] },
    p2: { board: [{ cardId: "ogn-219-298" }] },
  });
  for (const rune of Object.values(game.state.cards)
    .filter(
      (card) => card.controller === "p1" && card.zone === "board" && card.cardId === "ogn-126-298",
    )
    .slice(0, 2))
    game.playerOne.rune(rune.id, "energy");
  game.playerOne.play(game.state.players.p1.hand[0]!);
  game.resolveChain();
  const state = game.state;
  expect(state.prompt?.type).toBe("targets");
  const friend = game.id("p1", "ogn-219-298", "board");
  const onAction = vi.fn((action: Action) => {
    game.playerOne.act(action);
    return true;
  });
  function Board() {
    const input = useAutomatedBoard({
      state,
      disabled: false,
      actions: [...paymentActionDrafts(state, "p1")],
      more: false,
      onMore: vi.fn(),
      onAction,
      onPayment: vi.fn(() => true),
    });
    expect(input.interaction.candidateIds.has(friend)).toBe(true);
    return (
      <>
        {input.controls}
        <button onClick={() => input.interaction.onCard(friend)}>Choose friendly unit</button>
        <button
          onClick={() =>
            input.interaction.onCard(
              Object.values(state.cards).find(
                (card) => card.controller === "p1" && card.cardId === "ogn-126-298" && card.ready,
              )!.id,
            )
          }
        >
          Choose a resource first
        </button>
      </>
    );
  }
  render(
    <MantineProvider env="test">
      <Board />
    </MantineProvider>,
  );
  expect(screen.queryByRole("button", { name: "Confirm action" })).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Choose a resource first" }));
  expect(screen.getByRole("button", { name: "Gain 1 Energy" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Close card action" }));
  fireEvent.click(screen.getByRole("button", { name: "Choose friendly unit" }));
  await waitFor(() => expect(onAction).toHaveBeenCalledTimes(1));
  game.resolveChain();
  expect(game.state.cards[friend]!.buff).toBe(1);
});

it("plays an unambiguous hand card on click and blocks a second gesture while payment is pending", async () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-136-298"], board: runeBoard(2, ["body"]) },
  });
  const state = game.state;
  const card = state.players.p1.hand[0]!;
  const onPayment = vi.fn((commands: readonly Action[]) => {
    for (const command of commands) game.playerOne.act(command);
    return true;
  });
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => true),
      onPayment,
    }),
  );
  act(() => {
    expect(result.current.interaction.onCard(card)).toBe(true);
    expect(result.current.interaction.onCard(card)).toBe(false);
  });
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
  expect(game.state.cards[card]!.zone).toBe("board");
});

it("offers Energy or Power once, then commits the chosen rune action without review", async () => {
  const game = new RiftboundTestEngine({ p1: { board: runeBoard(1, ["body"]) } });
  const state = game.state;
  const rune = Object.values(state.cards).find(
    (c) => c.controller === "p1" && c.zone === "board" && c.cardId === "ogn-126-298",
  )!.id;
  const onAction = vi.fn((a: Action) => {
    game.playerOne.act(a);
    return true;
  });
  function Board() {
    const board = useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction,
      onPayment: vi.fn(() => true),
    });
    return (
      <>
        {board.controls}
        <button onClick={() => board.interaction.onCard(rune)}>Choose rune</button>
      </>
    );
  }
  render(
    <MantineProvider env="test">
      <Board />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Choose rune" }));
  expect(onAction).not.toHaveBeenCalled();
  expect(screen.queryByText("Confirm action")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Gain 1 Energy" }));
  await waitFor(() => expect(onAction).toHaveBeenCalledTimes(1));
  expect(game.state.players.p1.energy).toBe(1);
  expect(game.state.cards[rune]!.ready).toBe(false);
});

it("recycles an exhausted rune with one card click", async () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-126-298", ready: false }] },
  });
  const state = game.state;
  const rune = game.id("p1", "ogn-126-298", "board");
  const onAction = vi.fn((a: Action) => {
    game.playerOne.act(a);
    return true;
  });
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction,
      onPayment: vi.fn(() => true),
    }),
  );
  act(() => {
    result.current.interaction.onCard(rune);
  });
  await waitFor(() => expect(onAction).toHaveBeenCalledTimes(1));
  expect(game.state.cards[rune]!.zone).toBe("runeDeck");
  expect(game.state.players.p1.power.body).toBe(1);
});

it("keeps exact resource selection available when automatic payment is off", async () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-136-298"], board: runeBoard(2, ["body"]) },
  });
  const state = game.state;
  const onPayment = vi.fn((_actions: readonly Action[]) => true);
  function Board() {
    const board = useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => true),
      onPayment,
    });
    return (
      <>
        {board.controls}
        <button onClick={() => board.interaction.paymentPreference?.onChange(false)}>
          Manual payment
        </button>
        <button onClick={() => board.interaction.onCard(state.players.p1.hand[0]!)}>
          Play Rookie
        </button>
      </>
    );
  }
  render(
    <MantineProvider env="test">
      <Board />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Manual payment" }));
  fireEvent.click(screen.getByRole("button", { name: "Play Rookie" }));
  expect(screen.getByRole("checkbox", { name: "Choose Power to spend" })).toBeTruthy();
  expect(onPayment).not.toHaveBeenCalled();
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Play card" }).hasAttribute("disabled")).toBe(false),
  );
  fireEvent.click(screen.getByRole("button", { name: "Play card" }));
  expect(onPayment).toHaveBeenCalledTimes(1);
});

it("moves a unit after selecting its board destination without another confirmation", async () => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-219-298" }] } });
  const state = game.state;
  const card = game.id("p1", "ogn-219-298", "board");
  const onAction = vi.fn((a: Action) => {
    game.playerOne.act(a);
    return true;
  });
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction,
      onPayment: vi.fn(() => true),
    }),
  );
  act(() => {
    result.current.interaction.onCard(card);
  });
  expect(onAction).not.toHaveBeenCalled();
  act(() => {
    result.current.interaction.onZone("zone:shared:play");
  });
  await waitFor(() => expect(onAction).toHaveBeenCalledTimes(1));
  expect(game.state.cards[card]!.location).toBe(state.battlefields[0]!.id);
});

it("commits one native funded play after a legal card drop, and rejects an invalid drop", async () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-136-298"], board: runeBoard(2, ["body"]) },
  });
  const initial = game.state;
  const card = initial.players.p1.hand[0]!;
  const onAction = vi.fn((_action: Action) => true);
  const onPayment = vi.fn((_actions: readonly Action[]) => true);
  const { result, rerender } = renderHook(
    ({ disabled }) =>
      useAutomatedBoard({
        state: initial,
        disabled,
        actions: [],
        more: false,
        onMore: vi.fn(),
        onAction,
        onPayment,
      }),
    { initialProps: { disabled: false } },
  );
  act(() => {
    expect(result.current.interaction.onDrop(card, "zone:p1:discard")).toBe(false);
  });
  expect(onAction).not.toHaveBeenCalled();
  expect(onPayment).not.toHaveBeenCalled();
  act(() => {
    expect(result.current.interaction.onDrop(card, "zone:p1:base")).toBe(true);
  });
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
  const commands = onPayment.mock.calls[0]![0];
  let state = game.state;
  for (const command of commands) {
    const next = applyAction(state, "p1", command);
    if (!next.ok) throw new Error(next.error);
    state = next.state;
  }
  expect(state.cards[card]?.location).toBe("p1:base");
  expect(state.cards[card]?.zone).toBe("board");
  rerender({ disabled: true });
  expect(onPayment).toHaveBeenCalledTimes(1);
  expect(result.current.interaction.canDrag(card)).toBe(false);
  expect(result.current.interaction.onDrop(card, "zone:p1:base")).toBe(false);
});

it("prepares payment during a drag without a helper menu or a command before release", async () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-136-298"], board: runeBoard(2, ["body"]) },
  });
  const state = game.state;
  const card = state.players.p1.hand[0]!;
  const onPayment = vi.fn((commands: readonly Action[]) => {
    for (const command of commands) game.playerOne.act(command);
    return true;
  });
  const onAction = vi.fn(() => true);
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction,
      onPayment,
    }),
  );
  const controls = render(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  act(() => result.current.interaction.onDragStart(card));
  controls.rerender(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  expect(screen.queryByRole("region", { name: "Card action" })).toBeNull();
  expect(result.current.interaction.dragSource).toBe(card);
  // Let the native payment preview reply while the pointer is still held.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
  expect(onAction).not.toHaveBeenCalled();
  expect(onPayment).not.toHaveBeenCalled();
  expect(game.state.cards[card]!.zone).toBe("hand");
  act(() => {
    expect(result.current.interaction.onDrop(card, "zone:p1:base")).toBe(true);
  });
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
  controls.rerender(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  expect(screen.queryByRole("region", { name: "Card action" })).toBeNull();
  expect(game.state.cards[card]!.zone).toBe("board");
  expect(game.state.cards[card]!.location).toBe("p1:base");
});

it("cancels or rejects a drag without a helper menu or a native command", async () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-136-298"], board: runeBoard(2, ["body"]) },
  });
  const state = game.state;
  const card = state.players.p1.hand[0]!;
  const onPayment = vi.fn(() => true),
    onAction = vi.fn(() => true);
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction,
      onPayment,
    }),
  );
  act(() => result.current.interaction.onDragStart(card));
  act(() => result.current.interaction.onDragCancel?.());
  expect(result.current.interaction.dragSource).toBeUndefined();
  act(() => result.current.interaction.onDragStart(card));
  act(() => {
    expect(result.current.interaction.onDrop(card, "zone:p1:discard")).toBe(false);
  });
  expect(result.current.interaction.dragSource).toBeUndefined();
  render(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  expect(screen.queryByRole("region", { name: "Card action" })).toBeNull();
  expect(onAction).not.toHaveBeenCalled();
  expect(onPayment).not.toHaveBeenCalled();
  expect(game.state.cards[card]!.zone).toBe("hand");
});

it("releases a rejected native submission without opening the source menu", async () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-136-298"], board: runeBoard(2, ["body"]) },
  });
  const state = game.state,
    card = state.players.p1.hand[0]!;
  const onPayment = vi.fn(() => false);
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => false),
      onPayment,
    }),
  );
  act(() => result.current.interaction.onDragStart(card));
  act(() => {
    expect(result.current.interaction.onDrop(card, "zone:p1:base")).toBe(true);
  });
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
  expect(result.current.interaction.dragSource).toBeUndefined();
  render(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  expect(screen.queryByRole("region", { name: "Card action" })).toBeNull();
  expect(game.state.cards[card]!.zone).toBe("hand");
});

it("continues a forced free play automatically when the native engine has no remaining choice", async () => {
  const before = createDecisionScene("order");
  if (before.prompt?.type !== "playOrder") throw new Error("Expected native play order");
  const ordered = applyAction(before, "p1", { type: "chooseCards", cards: before.prompt.cards });
  if (!ordered.ok) throw new Error(ordered.error);
  const state = ordered.state;
  expect(state.prompt?.type).toBe("finalizePlay");
  const onPayment = vi.fn((commands: readonly Action[]) => {
    expect(commands).toHaveLength(1);
    expect(applyAction(state, "p1", commands[0]!).ok).toBe(true);
    return true;
  });
  renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [...paymentActionDrafts(state, "p1")],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => true),
      onPayment,
    }),
  );
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
  expect(onPayment.mock.calls[0]![0][0]!.type).toBe("play");
});

it.each(["zone:shared:play", "zone:shared:battlefieldTwo"])(
  "stages one dragged unit at %s before confirming a native move",
  async (target) => {
    const game = new RiftboundTestEngine({
      p1: { board: Array.from({ length: 3 }, () => ({ cardId: "ogn-219-298" })) },
    });
    const state = game.state;
    const card = Object.values(state.cards).find(
      (card) => card.cardId === "ogn-219-298" && card.controller === "p1" && card.zone === "board",
    )!.id;
    const onAction = vi.fn((_action: Action) => true);
    const { result } = renderHook(() =>
      useAutomatedBoard({
        state,
        disabled: false,
        actions: [],
        more: false,
        onMore: vi.fn(),
        onAction,
        onPayment: vi.fn(() => true),
      }),
    );
    act(() => result.current.interaction.onDragStart(card));
    expect(result.current.interaction.canDrop(target)).toBe(true);
    act(() => expect(result.current.interaction.onDrop(card, target)).toBe(true));
    expect(onAction).not.toHaveBeenCalled();
    act(() => result.current.interaction.movePlan?.confirm());
    await waitFor(() => expect(onAction).toHaveBeenCalledTimes(1));
    const action = onAction.mock.calls[0]![0];
    expect(action).toEqual({
      type: "move",
      cards: [card],
      destination: game.state.battlefields[target.endsWith("battlefieldTwo") ? 1 : 0]!.id,
    });
    expect(applyAction(game.state, "p1", action).ok).toBe(true);
  },
);

it.each([1, 2])("commits a quick drop only if no second unit can join (%i ready)", (count) => {
  const { state } = new RiftboundTestEngine({
    p1: { board: Array.from({ length: count }, () => ({ cardId: "ogn-219-298" })) },
  });
  const card = Object.values(state.cards).find(
    (c) => c.controller === "p1" && c.zone === "board" && c.cardId === "ogn-219-298",
  )!;
  const onAction = vi.fn((action: Action) => applyAction(state, "p1", action).ok);
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction,
      onPayment: vi.fn(() => true),
    }),
  );
  act(() => result.current.interaction.onDragStart(card.id));
  act(() =>
    expect(
      result.current.interaction.onDrop(card.id, "zone:shared:play", { quickMove: true }),
    ).toBe(true),
  );
  if (count === 1) {
    expect(result.current.interaction.movePlan).toBeUndefined();
    expect(onAction).toHaveBeenCalledExactlyOnceWith({
      type: "move",
      cards: [card.id],
      destination: state.battlefields[0]!.id,
    });
  } else {
    expect(result.current.interaction.movePlan?.count).toBe(1);
    act(() => result.current.interaction.movePlan?.cancel());
    expect(result.current.interaction.movePlan).toBeUndefined();
    expect(onAction).not.toHaveBeenCalled();
  }
});

it.each([2, 3])("drags %i selected units without an obstructing card menu", async (count) => {
  const game = new RiftboundTestEngine({
    p1: { board: Array.from({ length: 3 }, () => ({ cardId: "ogn-219-298" })) },
  });
  const initial = game.state;
  const cards = Object.values(initial.cards)
    .filter(
      (card) => card.controller === "p1" && card.zone === "board" && card.cardId === "ogn-219-298",
    )
    .map((card) => card.id);
  const onAction = vi.fn((_action: Action) => true);
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state: initial,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction,
      onPayment: vi.fn(() => true),
    }),
  );
  act(() => {
    result.current.interaction.onCard(cards[0]!, true);
  });
  const controls = render(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  expect(screen.queryByRole("region", { name: "Card action" })).toBeNull();
  for (const card of cards.slice(1, count))
    act(() => {
      result.current.interaction.onCard(card, true);
    });
  controls.rerender(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  expect(screen.queryByRole("region", { name: "Card action" })).toBeNull();
  act(() => result.current.interaction.onDragStart(cards[0]!));
  expect(result.current.interaction.selectedIds).toEqual(new Set(cards.slice(0, count)));
  expect(result.current.interaction.canDrop("zone:shared:play")).toBe(true);
  act(() => {
    result.current.interaction.onDrop(cards[0]!, "zone:shared:play");
  });
  expect(onAction).not.toHaveBeenCalled();
  act(() => result.current.interaction.movePlan?.confirm());
  await waitFor(() => expect(onAction).toHaveBeenCalledTimes(1));
  const action = onAction.mock.calls[0]![0];
  expect(action).toEqual({
    type: "move",
    cards: cards.slice(0, count),
    destination: game.state.battlefields[0]!.id,
  });
  expect(applyAction(game.state, "p1", action).ok).toBe(true);
});

it("routes board-menu turn actions through the same pending-action lock as the turn button", () => {
  const game = new RiftboundTestEngine({ p1: {}, p2: {} });
  const onAction = vi.fn(() => true);
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state: game.state,
      disabled: false,
      actions: [...paymentActionDrafts(game.state, "p1")],
      more: false,
      onMore: vi.fn(),
      onAction,
      onPayment: vi.fn(() => true),
    }),
  );
  expect(result.current.interaction.advance).toBeDefined();
  act(() => {
    result.current.interaction.advance?.run();
    result.current.interaction.advance?.run();
  });
  expect(onAction).toHaveBeenCalledTimes(1);
  expect(onAction).toHaveBeenCalledWith({ type: "endTurn" });
});

it("uses seat two’s board to fund a playable card and end the turn", async () => {
  const game = new RiftboundTestEngine({
    p2: { hand: ["ogn-136-298"], board: runeBoard(5, ["body"]) },
  });
  game.playerOne.endTurn();
  const state = game.state;
  expect(state.priority).toBe("p2");
  const onAction = vi.fn(() => true);
  const onPayment = vi.fn(() => true);
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      viewerId: "p2",
      disabled: false,
      actions: [...paymentActionDrafts(state, "p2")],
      more: false,
      onMore: vi.fn(),
      onAction,
      onPayment,
    }),
  );
  const card = state.players.p2.hand[0]!;
  await waitFor(() => expect(result.current.interaction.actionState(card)).toBe("available"));
  const controls = render(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  expect(screen.getByRole("button", { name: "End turn" }).hasAttribute("disabled")).toBe(false);
  controls.unmount();
  act(() => {
    expect(result.current.interaction.onDrop(card, "zone:p2:base")).toBe(true);
  });
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
  expect(onPayment.mock.calls[0]).toEqual([
    expect.arrayContaining([expect.objectContaining({ type: "play", card })]),
  ]);
});

it("marks the response owner independently of the active turn", () => {
  const initial = createDecisionScene("chain");
  const passed = applyAction(initial, "p1", { type: "pass" });
  if (!passed.ok) throw new Error(passed.error);
  const state = passed.state;
  // Passing priority offers p2 a response while p1 remains the turn owner.
  expect(state.turnPlayer).toBe("p1");
  expect(state.priority).toBe("p2");
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: true,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => true),
      onPayment: vi.fn(() => true),
    }),
  );
  expect(result.current.interaction.decisionOwner).toBe("p2");
});

it.each(["zone:shared:play", "zone:p2:base", "zone:p1:base"])(
  "stages a spell dropped on %s and casts only after clicking a legal unit",
  async (zone) => {
    const state = createDecisionScene("spell-lab");
    const spell = state.players.p1.hand.find((id) => state.cards[id]!.cardId === "ogn-009-298")!;
    const target = Object.values(state.cards).find(
      (card) => card.controller === "p2" && card.location === "battlefield:0",
    )!.id;
    const onPayment = vi.fn((commands: readonly Action[]) => {
      let next = state;
      for (const command of commands) {
        const result = applyAction(next, "p1", command);
        if (!result.ok) throw new Error(result.error);
        next = result.state;
      }
      expect(
        next.chain
          .at(-1)
          ?.targets.flat()
          .map((entry) => entry.id),
      ).toEqual([target]);
      return true;
    });
    const { result } = renderHook(() =>
      useAutomatedBoard({
        state,
        disabled: false,
        actions: [],
        more: false,
        onMore: vi.fn(),
        onAction: vi.fn(() => true),
        onPayment,
      }),
    );
    act(() => result.current.interaction.onDragStart(spell));
    expect(result.current.interaction.canDrop(zone)).toBe(true);
    act(() => expect(result.current.interaction.onDrop(spell, zone)).toBe(true));
    expect(onPayment).not.toHaveBeenCalled();
    expect(result.current.interaction.candidateIds.has(target)).toBe(true);
    const controls = render(
      <MantineProvider env="test">{result.current.controls}</MantineProvider>,
    );
    expect(screen.getByText("Choose a highlighted target on the board.")).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Choice options" })).toBeNull();
    controls.unmount();
    act(() => {
      result.current.interaction.onCard(target);
    });
    await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
  },
);

it("stages the asking unit while a play trigger waits for its target", () => {
  const state = createDecisionScene("play-trigger");
  if (state.prompt?.type !== "targets") throw new Error("Scene must stop on a targets prompt");
  const pitRookie = state.prompt.trigger.source.id;
  const target = state.prompt.candidates.flat()[0]!;
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => true),
      onPayment: vi.fn(() => true),
    }),
  );
  expect(state.prompt).toMatchObject({ type: "targets", player: "p1" });
  expect(result.current.interaction.candidateIds.has(target)).toBe(true);
  expect(result.current.staging).toMatchObject({
    pending: { id: expect.stringMatching(/^choosing:/), card: pitRookie, resolving: false },
    aim: { targetSelectors: [`[data-riftbound-card="${target}"]`] },
  });
  render(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  expect(screen.getByText("Choose a highlighted card.")).toBeTruthy();
  expect(document.querySelector(".riftbound-choose-effect")?.textContent).toContain(
    "buff another friendly unit",
  );
});

it("stages nothing for the focus while the board has no pending decision", () => {
  const state = createDecisionScene("main");
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => true),
      onPayment: vi.fn(() => true),
    }),
  );
  expect(result.current.staging).toBeUndefined();
});

it("casts a targeted spell directly onto a legal unit", async () => {
  const state = createDecisionScene("spell-lab");
  const spell = state.players.p1.hand.find((id) => state.cards[id]!.cardId === "ogn-009-298")!;
  const target = Object.values(state.cards).find(
    (card) => card.controller === "p2" && card.location === "battlefield:0",
  )!.id;
  const onPayment = vi.fn(() => true);
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => true),
      onPayment,
    }),
  );
  act(() => result.current.interaction.onDragStart(spell));
  act(() => expect(result.current.interaction.onDrop(spell, `attach:${target}`)).toBe(true));
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
});

it.each([
  ["Get Excited", "ogn-008-298", "ogn-083-298"],
  ["Get Excited", "ogn-008-298", "ogn-095-298"],
  ["Get Excited", "ogn-008-298", "ogn-134-298"],
  ["Get Excited", "ogn-008-298", "ogn-154-298"],
  ["Lunar Boon", "unl-125-219", "ogn-083-298"],
])("%s chooses %s as a discard, never a new spell", async (_, spell, discard) => {
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: [spell, discard, "ogn-219-298"],
        deck: ["ogn-219-298", "ogn-219-298"],
        board: runeBoard(12, ["fury", "chaos"]),
      },
      p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
    },
    ["ogn-280-298", "ogn-297-298"],
  );
  game.playerOne.energy(10);
  if (spell === "ogn-008-298") game.playerOne.power("ogn-007-298", 1);
  else game.playerOne.power("ogn-166-298", 1);
  const victim = game.id("p2", "ogn-088-298");
  game.playerOne.play(game.id("p1", spell), { targets: spell === "ogn-008-298" ? [[victim]] : [] });
  game.resolveChain();
  expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard" });
  const state = game.state;
  const discardId = game.id("p1", discard, "hand");
  const onAction = vi.fn((action: Action) => {
    game.playerOne.act(action);
    return true;
  });
  const onPayment = vi.fn(() => true);
  const { result } = renderHook(
    () =>
      useAutomatedBoard({
        state,
        disabled: false,
        actions: [],
        more: false,
        onMore: vi.fn(),
        onAction,
        onPayment,
      }),
    { wrapper: ({ children }) => <MantineProvider env="test">{children}</MantineProvider> },
  );
  const controls = render(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  expect(screen.getByText(/Your choice/)).toBeTruthy();
  expect(screen.getByText(/Resolving/)).toBeTruthy();
  expect(screen.queryByText(/Respond to/)).toBeNull();
  expect(screen.queryByRole("button", { name: /Pass priority/ })).toBeNull();
  controls.unmount();
  expect(result.current.interaction.canDrag(discardId)).toBe(false);
  act(() => {
    result.current.interaction.onCard(discardId);
  });
  await waitFor(() =>
    expect(onAction).toHaveBeenCalledExactlyOnceWith({ type: "chooseCards", cards: [discardId] }),
  );
  expect(onPayment).not.toHaveBeenCalled();
  expect(game.state.cards[discardId]!.zone).toBe("trash");
  expect(game.state.chain.some((item) => item.source.id === discardId)).toBe(false);
  if (spell === "ogn-008-298")
    expect(game.state.cards[victim]!.damage).toBe(
      discard === "ogn-095-298" ? 1 : discard === "ogn-134-298" ? 2 : 4,
    );
});

it.each([false, true])(
  "Falling Star preserves two target slots (same target: %s)",
  async (same) => {
    const game = new RiftboundTestEngine({
      p1: { hand: ["ogn-029-298"], board: runeBoard(12, ["fury"]) },
      p2: { board: [{ cardId: "ogn-088-298" }, { cardId: "ogn-219-298" }] },
    });
    const state = game.state;
    const spell = game.id("p1", "ogn-029-298", "hand");
    const first = game.id("p2", "ogn-088-298", "board");
    const second = same ? first : game.id("p2", "ogn-219-298", "board");
    const onPayment = vi.fn((commands: readonly Action[]) => {
      for (const command of commands) game.playerOne.act(command);
      game.resolveChain();
      expect(game.state.cards[first]!.damage).toBe(same ? 6 : 3);
      return true;
    });
    const { result } = renderHook(() =>
      useAutomatedBoard({
        state,
        disabled: false,
        actions: [],
        more: false,
        onMore: vi.fn(),
        onAction: vi.fn(() => true),
        onPayment,
      }),
    );
    act(() => {
      result.current.interaction.onCard(spell);
    });
    act(() => {
      result.current.interaction.onCard(first);
    });
    expect(onPayment).not.toHaveBeenCalled();
    expect(result.current.interaction.candidateIds.has(second)).toBe(true);
    act(() => {
      result.current.interaction.onCard(second);
    });
    await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
    const play = onPayment.mock.calls[0]?.[0]?.find((action: Action) => action.type === "play");
    expect(play).toMatchObject({ type: "play", card: spell, targets: [[first], [second]] });
  },
);

it("Challenge highlights the friendly role before the enemy role", async () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-128-298"], board: [...runeBoard(12, ["body"]), { cardId: "ogn-088-298" }] },
    p2: { board: [{ cardId: "ogn-219-298" }] },
  });
  const state = game.state;
  const spell = game.id("p1", "ogn-128-298", "hand");
  const friendly = game.id("p1", "ogn-088-298", "board");
  const enemy = game.id("p2", "ogn-219-298", "board");
  const onPayment = vi.fn((_commands: readonly Action[]) => true);
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => true),
      onPayment,
    }),
  );
  act(() => {
    result.current.interaction.onCard(spell);
  });
  expect(result.current.interaction.candidateIds.has(enemy)).toBe(false);
  expect(result.current.interaction.candidateIds.has(friendly)).toBe(true);
});

it.each([0, 1, 2])("Singularity confirms an optional set of %s targets", async (count) => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-105-298"], board: runeBoard(16, ["mind"]) },
    p2: { board: [{ cardId: "ogn-088-298" }, { cardId: "ogn-219-298" }] },
  });
  const state = game.state;
  const spell = game.id("p1", "ogn-105-298", "hand");
  const ids = [game.id("p2", "ogn-088-298", "board"), game.id("p2", "ogn-219-298", "board")];
  const onPayment = vi.fn((commands: readonly Action[]) => {
    for (const command of commands) game.playerOne.act(command);
    expect(game.state.chain.at(-1)?.targets[0]?.map((ref) => ref.id)).toEqual(ids.slice(0, count));
    return true;
  });
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => true),
      onPayment,
    }),
  );
  act(() => {
    result.current.interaction.onCard(spell);
  });
  // A selected unit can be deselected without submitting the spell.
  act(() => {
    result.current.interaction.onCard(ids[0]!);
  });
  expect(result.current.interaction.candidateIds.has(ids[0]!)).toBe(true);
  act(() => {
    result.current.interaction.onCard(ids[0]!);
  });
  for (const id of ids.slice(0, count))
    act(() => {
      result.current.interaction.onCard(id);
    });
  expect(onPayment).not.toHaveBeenCalled();
  render(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  fireEvent.click(
    screen.getByRole("button", {
      name: count ? `Confirm ${count} target${count === 1 ? "" : "s"}` : "Choose no targets",
    }),
  );
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
});

it.each([0, 1])("Lost to the Sands chooses mode %s before its target", async (mode) => {
  const state = createDecisionScene("lost-sands");
  const spell = state.players.p1.hand[0]!;
  const unit = Object.values(state.cards).find((card) => card.cardId === "ogn-088-298")!.id;
  const gear = Object.values(state.cards).find((card) => card.cardId === "ogn-090-298")!.id;
  const onPayment = vi.fn((commands: readonly Action[]) => {
    let next = state;
    for (const command of commands) {
      const accepted = applyAction(next, "p1", command);
      if (!accepted.ok) throw new Error(accepted.error);
      next = accepted.state;
    }
    expect(next.chain.at(-1)?.targets[0]?.[0]?.id).toBe(mode ? gear : unit);
    return true;
  });
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => true),
      onPayment,
    }),
  );
  act(() => {
    result.current.interaction.onCard(spell);
  });
  expect(result.current.interaction.candidateIds.size).toBe(0);
  const controls = render(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  fireEvent.click(
    screen.getByRole("button", {
      name: mode ? "Kill a gear" : "Deal 4 to a unit at a battlefield",
    }),
  );
  controls.unmount();
  expect(result.current.interaction.candidateIds.has(mode ? gear : unit)).toBe(true);
  expect(result.current.interaction.candidateIds.has(mode ? unit : gear)).toBe(false);
  act(() => {
    result.current.interaction.onCard(mode ? gear : unit);
  });
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
  expect(onPayment.mock.calls[0]![0].find((action) => action.type === "play")).toMatchObject({
    modes: [mode],
  });
});

it.each([false, true])(
  "Blood Rush declares Repeat=%s before choosing its target slots",
  async (repeat) => {
    const game = new RiftboundTestEngine({
      p1: { hand: ["sfd-003-221"], board: [...runeBoard(8, ["fury"]), { cardId: "ogn-088-298" }] },
    });
    const state = game.state;
    const spell = game.id("p1", "sfd-003-221", "hand");
    const target = game.id("p1", "ogn-088-298", "board");
    const onPayment = vi.fn((commands: readonly Action[]) => {
      for (const command of commands) game.playerOne.act(command);
      expect(game.state.chain.at(-1)?.targets).toHaveLength(repeat ? 2 : 1);
      return true;
    });
    const { result } = renderHook(() =>
      useAutomatedBoard({
        state,
        disabled: false,
        actions: [],
        more: false,
        onMore: vi.fn(),
        onAction: vi.fn(() => true),
        onPayment,
      }),
    );
    act(() => {
      result.current.interaction.onCard(spell);
    });
    expect(result.current.interaction.candidateIds.size).toBe(0);
    const controls = render(
      <MantineProvider env="test">{result.current.controls}</MantineProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: repeat ? "Repeat 1 time" : "No repeat" }));
    controls.unmount();
    act(() => {
      result.current.interaction.onCard(target);
    });
    if (repeat) {
      expect(onPayment).not.toHaveBeenCalled();
      expect(result.current.interaction.candidateIds.has(target)).toBe(true);
      act(() => {
        result.current.interaction.onCard(target);
      });
    }
    await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
  },
);

it.each([false, true])(
  "Ruthless Strike chooses its optional discard before responses (paid=%s)",
  async (paid) => {
    const game = new RiftboundTestEngine({
      p1: { hand: ["ven-008-166", "ogn-083-298"], board: runeBoard(10, ["fury", "mind"]) },
      p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
    });
    const state = game.state;
    const spell = game.id("p1", "ven-008-166", "hand");
    const discard = game.id("p1", "ogn-083-298", "hand");
    const victim = game.id("p2", "ogn-088-298", "board");
    const onPayment = vi.fn((commands: readonly Action[]) => {
      for (const command of commands) game.playerOne.act(command);
      expect(game.state.cards[discard]!.zone).toBe(paid ? "trash" : "hand");
      expect(game.state.chain.at(-1)?.source.id).toBe(spell);
      expect(game.state.cards[victim]!.damage).toBe(0);
      game.resolveChain();
      expect(game.state.cards[victim]!.damage).toBe(paid ? 5 : 3);
      return true;
    });
    const { result } = renderHook(() =>
      useAutomatedBoard({
        state,
        disabled: false,
        actions: [],
        more: false,
        onMore: vi.fn(),
        onAction: vi.fn(() => true),
        onPayment,
      }),
    );
    act(() => {
      result.current.interaction.onCard(spell);
    });
    act(() => {
      result.current.interaction.onCard(victim);
    });
    expect(onPayment).not.toHaveBeenCalled();
    expect(result.current.interaction.handChoiceLabel).toBe("Discard");
    expect(result.current.interaction.canDrag(discard)).toBe(false);
    act(() => expect(result.current.interaction.onCard(victim)).toBe(false));
    if (paid)
      act(() => {
        result.current.interaction.onCard(discard);
      });
    expect(game.state.cards[discard]!.zone).toBe("hand");
    render(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
    fireEvent.click(
      screen.getByRole("button", { name: paid ? "Pay selected cost" : "Decline optional cost" }),
    );
    await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
  },
);

it.each([
  ["ogn-048-298", "Exhaust"],
  ["unl-173-219", "Kill"],
])("%s explicitly selects a unit to %s as its additional cost", async (spellId, verb) => {
  const state = createDecisionScene("additional-costs");
  const spell = state.players.p1.hand.find((id) => state.cards[id]!.cardId === spellId)!;
  const unit = Object.values(state.cards).find(
    (card) => card.cardId === "ogn-088-298" && card.controller === "p1",
  )!.id;
  const onPayment = vi.fn((commands: readonly Action[]) => {
    let next = state;
    for (const command of commands) {
      const accepted = applyAction(next, "p1", command);
      if (!accepted.ok) throw new Error(accepted.error);
      next = accepted.state;
    }
    expect(next.chain.at(-1)?.source.id).toBe(spell);
    if (verb === "Kill") expect(next.cards[unit]!.zone).toBe("trash");
    else expect(next.cards[unit]!.ready).toBe(false);
    return true;
  });
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => true),
      onPayment,
    }),
  );
  act(() => {
    result.current.interaction.onCard(spell);
  });
  expect(result.current.interaction.candidateIds.has(unit)).toBe(true);
  expect(result.current.interaction.handChoiceLabel).toBe(verb);
  act(() => {
    result.current.interaction.onCard(unit);
  });
  expect(onPayment).not.toHaveBeenCalled();
  const controls = render(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  if (verb === "Kill")
    expect(screen.queryByRole("button", { name: "Decline optional cost" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Pay selected cost" }));
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
  controls.unmount();
});

it("Bonds of Strength keeps repeated pairs separate and allows the same pair again", async () => {
  const state = createDecisionScene("bonds-strength");
  const spell = state.players.p1.hand[0]!;
  const first = Object.values(state.cards).find(
    (card) => card.controller === "p1" && card.zone === "board" && card.cardId === "ogn-219-298",
  )!.id;
  const second = Object.values(state.cards).find(
    (card) => card.controller === "p1" && card.zone === "board" && card.cardId === "ogn-088-298",
  )!.id;
  const onPayment = vi.fn((commands: readonly Action[]) => {
    let next = state;
    for (const command of commands) {
      const accepted = applyAction(next, "p1", command);
      if (!accepted.ok) throw new Error(accepted.error);
      next = accepted.state;
    }
    expect(next.chain.at(-1)?.targets.map((group) => group.map((ref) => ref.id))).toEqual([
      [first, second],
      [first, second],
    ]);
    return true;
  });
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => true),
      onPayment,
    }),
  );
  const controls = render(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  act(() => {
    result.current.interaction.onCard(spell);
  });
  controls.rerender(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Repeat 1 time" }));
  for (let group = 0; group < 2; group++) {
    expect([...result.current.interaction.candidateIds], `target group ${group + 1}`).toContain(
      first,
    );
    expect(result.current.interaction.candidateIds.has(second)).toBe(true);
    act(() => {
      result.current.interaction.onCard(first);
    });
    expect(onPayment).not.toHaveBeenCalled();
    act(() => {
      result.current.interaction.onCard(second);
    });
    expect(onPayment).not.toHaveBeenCalled();
    controls.rerender(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Confirm 2 targets" }));
  }
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
});

it.each([false, true])(
  "Piercing Light keeps its optional second target distinct (chosen=%s)",
  async (chosen) => {
    const game = new RiftboundTestEngine({
      p1: { hand: ["sfd-023-221"], board: [...runeBoard(12, ["fury"]), { cardId: "ogn-219-298" }] },
      p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
    });
    const state = game.state;
    const spell = game.id("p1", "sfd-023-221", "hand");
    const first = game.id("p2", "ogn-088-298", "board");
    const second = game.id("p1", "ogn-219-298", "board");
    const onPayment = vi.fn((commands: readonly Action[]) => {
      for (const command of commands) game.playerOne.act(command);
      expect(game.state.chain.at(-1)?.targets.map((group) => group.map((ref) => ref.id))).toEqual([
        [first],
        chosen ? [second] : [],
      ]);
      return true;
    });
    const { result } = renderHook(() =>
      useAutomatedBoard({
        state,
        disabled: false,
        actions: [],
        more: false,
        onMore: vi.fn(),
        onAction: vi.fn(() => true),
        onPayment,
      }),
    );
    act(() => {
      result.current.interaction.onCard(spell);
    });
    const controls = render(
      <MantineProvider env="test">{result.current.controls}</MantineProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "No repeat" }));
    act(() => {
      result.current.interaction.onCard(first);
    });
    expect(result.current.interaction.candidateIds.has(first)).toBe(false);
    expect(result.current.interaction.candidateIds.has(second)).toBe(true);
    if (chosen)
      act(() => {
        result.current.interaction.onCard(second);
      });
    expect(onPayment).not.toHaveBeenCalled();
    controls.rerender(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
    fireEvent.click(
      screen.getByRole("button", { name: chosen ? "Confirm 1 target" : "Skip this step" }),
    );
    await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
  },
);

it.each(["zone:shared:battlefieldTwo", "zone:p2:base"])(
  "Charm chooses %s on the board after choosing its unit",
  async (zone) => {
    const state = createDecisionScene("charm");
    const spell = state.players.p1.hand[0]!;
    const victim = Object.values(state.cards).find(
      (card) => card.controller === "p2" && card.cardId === "ogn-088-298" && card.zone === "board",
    )!.id;
    const destination = zone === "zone:p2:base" ? "p2:base" : "battlefield:1";
    const onPayment = vi.fn((commands: readonly Action[]) => {
      let next = state;
      for (const command of commands) {
        const accepted = applyAction(next, "p1", command);
        if (!accepted.ok) throw new Error(accepted.error);
        next = accepted.state;
      }
      expect(next.chain.at(-1)?.destinations).toEqual([destination]);
      expect(next.chain.at(-1)?.targets[0]?.[0]?.id).toBe(victim);
      return true;
    });
    const { result } = renderHook(() =>
      useAutomatedBoard({
        state,
        disabled: false,
        actions: [],
        more: false,
        onMore: vi.fn(),
        onAction: vi.fn(() => true),
        onPayment,
      }),
    );
    act(() => {
      result.current.interaction.onCard(spell);
    });
    act(() => {
      result.current.interaction.onCard(victim);
    });
    expect(onPayment).not.toHaveBeenCalled();
    expect(result.current.interaction.candidateIds.has(destination)).toBe(true);
    act(() => expect(result.current.interaction.onZone(zone)).toBe(true));
    await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
  },
);

it("Moonfall selects a battlefield through its board zone before its optional unit", async () => {
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["unl-198-219"],
      board: [...runeBoard(8, ["mind"]), { cardId: "ogn-219-298", location: "battlefield:0" }],
    },
    p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:1" }] },
  });
  const state = game.state;
  const spell = game.id("p1", "unl-198-219", "hand");
  const onPayment = vi.fn((commands: readonly Action[]) => {
    for (const command of commands) game.playerOne.act(command);
    expect(game.state.chain.at(-1)?.targets.map((group) => group.map((ref) => ref.id))).toEqual([
      ["battlefield:0"],
      [],
    ]);
    return true;
  });
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => true),
      onPayment,
    }),
  );
  act(() => {
    result.current.interaction.onCard(spell);
  });
  expect(result.current.interaction.candidateIds.has("battlefield:0")).toBe(true);
  act(() => expect(result.current.interaction.onZone("zone:shared:play")).toBe(true));
  expect(onPayment).not.toHaveBeenCalled();
  render(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Skip this step" }));
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
});

it("keeps a triggered battlefield choice separate from its optional unit target", async () => {
  const game = new RiftboundTestEngine(
    {
      p1: { hand: ["rad-107-167"], board: runeBoard(2, ["chaos"]) },
      p2: {
        board: [
          { cardId: "ogn-219-298", location: "battlefield:0" },
          { cardId: "ogn-088-298", location: "battlefield:1" },
        ],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
  game.playerOne.energy(2);
  game.playerOne.play(game.id("p1", "rad-107-167", "hand"));
  game.resolveChain();
  const state = game.state;
  expect(state.prompt?.type).toBe("targets");
  const victim = game.id("p2", "ogn-219-298", "board");
  const elsewhere = game.id("p2", "ogn-088-298", "board");
  const onAction = vi.fn((action: Action) => {
    game.playerOne.act(action);
    return true;
  });
  const { result } = renderHook(
    () =>
      useAutomatedBoard({
        state,
        disabled: false,
        actions: [],
        more: false,
        onMore: vi.fn(),
        onAction,
        onPayment: vi.fn(() => true),
      }),
    { wrapper: ({ children }) => <MantineProvider env="test">{children}</MantineProvider> },
  );
  expect(result.current.interaction.candidateIds.has("battlefield:0")).toBe(true);
  expect(result.current.interaction.candidateIds.has(victim)).toBe(false);
  act(() => {
    result.current.interaction.onCard(victim);
  });
  expect(onAction).not.toHaveBeenCalled();
  act(() => {
    result.current.interaction.onCard("battlefield:0");
  });
  expect(onAction).not.toHaveBeenCalled();
  expect(result.current.interaction.candidateIds.has(victim)).toBe(true);
  expect(result.current.interaction.candidateIds.has(elsewhere)).toBe(false);
  act(() => {
    result.current.interaction.onCard(elsewhere);
  });
  expect(onAction).not.toHaveBeenCalled();
  expect(result.current.interaction.candidateIds.has("battlefield:0")).toBe(false);
  act(() => {
    result.current.interaction.onCard(victim);
  });
  await waitFor(() =>
    expect(onAction).toHaveBeenCalledExactlyOnceWith({
      type: "chooseTargets",
      targets: [["battlefield:0"], [victim]],
    }),
  );
});

it("submits a chosen battlefield immediately when the final optional target has no candidates", async () => {
  const game = new RiftboundTestEngine(
    {
      p1: { hand: ["rad-107-167"], board: runeBoard(2, ["chaos"]) },
      p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
  game.playerOne.energy(2);
  game.playerOne.play(game.id("p1", "rad-107-167", "hand"));
  game.resolveChain();
  const state = game.state;
  const onAction = vi.fn((action: Action) => {
    game.playerOne.act(action);
    return true;
  });
  function Board() {
    const board = useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction,
      onPayment: vi.fn(() => true),
    });
    return (
      <>
        {board.controls}
        <button onClick={() => board.interaction.onCard("battlefield:1")}>
          Choose empty battlefield
        </button>
      </>
    );
  }
  render(
    <MantineProvider env="test">
      <Board />
    </MantineProvider>,
  );
  expect(
    screen.getByRole("button", { name: /2 · Optional enemy unit/i }).hasAttribute("disabled"),
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Choose empty battlefield" }));
  await waitFor(() =>
    expect(onAction).toHaveBeenCalledExactlyOnceWith({
      type: "chooseTargets",
      targets: [["battlefield:1"], []],
    }),
  );
});

it("keeps an additional-cost discard beyond the first page reachable before responses", async () => {
  const game = new RiftboundTestEngine({
    p1: {
      hand: ["ven-008-166", ...Array.from({ length: 42 }, () => "ogn-083-298")],
      board: runeBoard(4, ["fury"]),
    },
    p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
  });
  const state = game.state;
  const spell = state.players.p1.hand[0]!;
  const discard = state.players.p1.hand.at(-1)!;
  const victim = game.id("p2", "ogn-088-298", "board");
  const onPayment = vi.fn((commands: readonly Action[]) => {
    for (const command of commands) game.playerOne.act(command);
    expect(game.state.cards[discard]!.zone).toBe("trash");
    expect(game.state.chain.at(-1)?.source.id).toBe(spell);
    expect(game.state.cards[victim]!.damage).toBe(0);
    return true;
  });
  function Board() {
    const board = useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => true),
      onPayment,
    });
    return (
      <>
        {board.controls}
        <button onClick={() => board.interaction.onCard(spell)}>Stage strike</button>
        <button onClick={() => board.interaction.onCard(victim)}>Choose victim</button>
        <button
          disabled={!board.interaction.candidateIds.has(discard)}
          onClick={() => board.interaction.onCard(discard)}
        >
          Discard last card
        </button>
      </>
    );
  }
  render(
    <MantineProvider env="test">
      <Board />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Stage strike" }));
  fireEvent.click(screen.getByRole("button", { name: "Choose victim" }));
  expect(screen.getByRole("button", { name: "Discard last card" }).hasAttribute("disabled")).toBe(
    true,
  );
  fireEvent.click(screen.getByRole("button", { name: "Show more cost choices" }));
  expect(screen.getByRole("button", { name: "Discard last card" }).hasAttribute("disabled")).toBe(
    false,
  );
  fireEvent.click(screen.getByRole("button", { name: "Discard last card" }));
  // This suite disables workers. Flush the payment promise and React effects
  // together so a large hand does not race the polling timeout on a busy CPU.
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Pay selected cost" }));
  });
  expect(onPayment).toHaveBeenCalledTimes(1);
});

it("targets a spell played by Blind Fury in ordered board steps", async () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-025-298"], board: runeBoard(12, ["fury"]) },
    p2: { deck: ["ogn-029-298"], board: [{ cardId: "ogn-088-298" }, { cardId: "ogn-219-298" }] },
  });
  game.playerOne.energy(10);
  game.playerOne.power("ogn-007-298", 2);
  game.playerOne.play(game.id("p1", "ogn-025-298", "hand"));
  game.resolveChain();
  const state = game.state;
  expect(state.prompt?.type).toBe("finalizePlay");
  if (state.prompt?.type !== "finalizePlay") throw new Error("Expected pending spell");
  const pending = state.prompt.pending.card;
  const victim = game.id("p2", "ogn-088-298", "board");
  const onPayment = vi.fn((commands: readonly Action[]) => {
    for (const command of commands) game.playerOne.act(command);
    expect(commands.at(-1)).toMatchObject({
      type: "play",
      card: pending,
      targets: [[victim], [victim]],
    });
    expect(game.state.cards[pending]!.owner).toBe("p2");
    expect(game.state.cards[victim]!.damage).toBe(0);
    game.resolveChain();
    expect(game.state.cards[victim]!.damage).toBe(6);
    return true;
  });
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [...paymentActionDrafts(state, "p1")],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => true),
      onPayment,
    }),
  );
  expect(result.current.interaction.candidateIds.has(victim)).toBe(true);
  act(() => {
    result.current.interaction.onCard(victim);
  });
  expect(onPayment).not.toHaveBeenCalled();
  act(() => {
    result.current.interaction.onCard(victim);
  });
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
});

it("keeps a nested free spell's optional additional cost before its responses", async () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-025-298", "ogn-083-298"], board: runeBoard(12, ["fury"]) },
    p2: { deck: ["ven-008-166"], board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
  });
  game.playerOne.energy(10);
  game.playerOne.power("ogn-007-298", 2);
  game.playerOne.play(game.id("p1", "ogn-025-298", "hand"));
  game.resolveChain();
  const state = game.state;
  if (state.prompt?.type !== "finalizePlay") throw new Error("Expected nested play");
  const pending = state.prompt.pending.card;
  const victim = game.id("p2", "ogn-088-298", "board");
  const discard = game.id("p1", "ogn-083-298", "hand");
  const onPayment = vi.fn((commands: readonly Action[]) => {
    for (const command of commands) game.playerOne.act(command);
    expect(game.state.cards[discard]!.zone).toBe("trash");
    expect(game.state.chain.at(-1)?.source.id).toBe(pending);
    expect(game.state.cards[victim]!.damage).toBe(0);
    return true;
  });
  function Board() {
    const board = useAutomatedBoard({
      state,
      disabled: false,
      actions: [...paymentActionDrafts(state, "p1")],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => true),
      onPayment,
    });
    return (
      <>
        {board.controls}
        <button onClick={() => board.interaction.onCard(victim)}>Choose damage target</button>
        <button onClick={() => board.interaction.onCard(discard)}>Choose discard cost</button>
      </>
    );
  }
  render(
    <MantineProvider env="test">
      <Board />
    </MantineProvider>,
  );
  expect(screen.queryByRole("button", { name: "Close card action" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Continue parent effect" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Choose damage target" }));
  expect(onPayment).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Choose discard cost" }));
  expect(game.state.cards[discard]!.zone).toBe("hand");
  fireEvent.click(screen.getByRole("button", { name: "Pay selected cost" }));
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
});

it("uses the native decision owner even if a consumer leaves its loading flag unlocked", () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["ogn-033-298", "ogn-083-298"], board: runeBoard(12, ["fury"]) },
    p2: { board: [{ cardId: "ogn-088-298" }] },
  });
  game.playerOne.energy(10);
  game.playerOne.power("ogn-007-298", 2);
  const victim = game.id("p2", "ogn-088-298", "board");
  game.playerOne.play(game.id("p1", "ogn-033-298", "hand"), { targets: [[victim]] });
  game.resolveChain();
  expect(game.state.prompt).toMatchObject({ type: "choice", player: "p2" });
  const handCard = game.id("p1", "ogn-083-298", "hand");
  const onAction = vi.fn(() => true);
  const onPayment = vi.fn(() => true);
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state: game.state,
      disabled: false,
      actions: [
        { type: "chooseOption", option: 0 },
        { type: "chooseOption", option: 1 },
      ],
      more: false,
      onMore: vi.fn(),
      onAction,
      onPayment,
    }),
  );
  expect(result.current.interaction.decisionOwner).toBe("p2");
  expect(result.current.interaction.candidateIds.size).toBe(0);
  expect(result.current.interaction.canDrag(handCard)).toBe(false);
  act(() => expect(result.current.interaction.onCard(handCard)).toBe(false));
  act(() => expect(result.current.interaction.onCard(victim)).toBe(false));
  render(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  expect(screen.queryByRole("region", { name: "Card action" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Pass priority" })).toBeNull();
  expect(onAction).not.toHaveBeenCalled();
  expect(onPayment).not.toHaveBeenCalled();
});

it.each([false, true])(
  "Mystic Reversal keeps or remakes ordered targets without replaying the spell (remake=%s)",
  async (remake) => {
    const state = createDecisionScene("remake-spell");
    if (state.prompt?.type !== "spellChoices") throw new Error("Expected spell choices");
    const chainId = state.prompt.chainItem;
    const victim = Object.values(state.cards).find(
      (card) => card.controller === "p2" && card.cardId === "ogn-088-298" && card.zone === "board",
    )!.id;
    const original = state.chain.find((item) => item.id === chainId)!;
    const onAction = vi.fn((action: Action) => {
      const result = applyAction(state, "p1", action);
      expect(result.ok).toBe(true);
      if (!result.ok) return false;
      const item = result.state.chain.find((item) => item.id === chainId)!;
      expect(item.targets.map((group) => group.map((ref) => ref.id))).toEqual(
        remake ? [[victim], [victim]] : original.targets.map((group) => group.map((ref) => ref.id)),
      );
      expect(result.state.players.p1.energy).toBe(state.players.p1.energy);
      expect(result.state.players.p1.power).toEqual(state.players.p1.power);
      expect(result.state.players.p1.finalized).toBe(state.players.p1.finalized);
      expect(item.source).toEqual(original.source);
      return true;
    });
    const onPayment = vi.fn(() => true);
    function Board() {
      const board = useAutomatedBoard({
        state,
        disabled: false,
        actions: [...paymentActionDrafts(state, "p1")],
        more: false,
        onMore: vi.fn(),
        onAction,
        onPayment,
      });
      return (
        <>
          {board.controls}
          <button onClick={() => board.interaction.onCard(victim)}>Choose new victim</button>
        </>
      );
    }
    render(
      <MantineProvider env="test">
        <Board />
      </MantineProvider>,
    );
    if (remake) {
      fireEvent.click(screen.getByRole("button", { name: "Choose new targets" }));
      fireEvent.click(screen.getByRole("button", { name: "Choose new victim" }));
      expect(onAction).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Choose new victim" }));
    } else fireEvent.click(screen.getByRole("button", { name: "Keep current choices" }));
    await waitFor(() => expect(onAction).toHaveBeenCalledTimes(1));
    expect(onAction.mock.calls[0]![0].type).toBe(remake ? "remakeChoices" : "keepChoices");
    expect(onPayment).not.toHaveBeenCalled();
  },
);

it("offers a mode for each execution when remaking a repeated Rocket Barrage", () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["sfd-077-221"], board: runeBoard(8, ["mind"]) },
    p2: { board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-040-298" }] },
  });
  const unit = game.id("p2", "ogn-219-298", "board");
  const gear = game.id("p2", "ogn-040-298", "board");
  game.playerOne.energy(8);
  game.playerOne.power(testRunes.mind, 2);
  game.playerOne.play(game.id("p1", "sfd-077-221"), {
    repeat: [0],
    modes: [1, 0],
    targets: [[gear], [unit]],
  });
  const state = {
    ...game.state,
    prompt: {
      type: "spellChoices" as const,
      player: "p1" as const,
      chainItem: game.state.chain[0]!.id,
    },
  };
  function Board() {
    return useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(),
      onPayment: vi.fn(),
    }).controls;
  }
  render(
    <MantineProvider env="test">
      <Board />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Choose new targets" }));
  expect(
    screen.getByRole("button", { name: "Kill a gear · Deal 4 to a unit in a base" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Deal 4 to a unit in a base · Kill a gear" }),
  ).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Kill a gear$/ })).toBeNull();
});

it("continues a forced spell that has no legal targets without casting it", async () => {
  const state = createDecisionScene("nested-impossible");
  if (state.prompt?.type !== "finalizePlay") throw new Error("Expected pending spell");
  const spell = state.prompt.pending.card;
  const onAction = vi.fn((action: Action) => {
    expect(action).toEqual({ type: "cancelPlay" });
    const result = applyAction(state, "p1", action);
    expect(result.ok).toBe(true);
    if (!result.ok) return false;
    expect(result.state.prompt).toBeUndefined();
    expect(result.state.chain.some((item) => item.spell === spell)).toBe(false);
    expect(result.state.cards[spell]!.zone).toBe("banished");
    return true;
  });
  const onPayment = vi.fn(() => true);
  function Board() {
    return useAutomatedBoard({
      state,
      disabled: false,
      actions: [...paymentActionDrafts(state, "p1")],
      more: false,
      onMore: vi.fn(),
      onAction,
      onPayment,
    }).controls;
  }
  render(
    <MantineProvider env="test">
      <Board />
    </MantineProvider>,
  );
  expect(screen.getByText(/has no legal play/)).toBeTruthy();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(onAction).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Continue parent effect" }));
  await waitFor(() => expect(onAction).toHaveBeenCalledTimes(1));
  expect(onPayment).not.toHaveBeenCalled();
});

it("does not offer a mode with no eligible targets", () => {
  const game = new RiftboundTestEngine({
    p1: { hand: ["rad-013-167"], board: runeBoard(4, ["fury"]) },
    p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
  });
  const state = game.state;
  function Board() {
    const board = useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => true),
      onPayment: vi.fn(() => true),
    });
    return (
      <>
        {board.controls}
        <button onClick={() => board.interaction.onCard(state.players.p1.hand[0]!)}>
          Choose spell
        </button>
      </>
    );
  }
  render(
    <MantineProvider env="test">
      <Board />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Choose spell" }));
  expect(screen.getByRole("button", { name: "Deal 4 to a unit at a battlefield" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Kill a gear" })).toBeNull();
});

it("stages a response spell and cancels only the uncommitted response draft", () => {
  const state = createDecisionScene("response-staging");
  const spell = state.players.p1.hand[0]!;
  const original = state.chain[0]!;
  const onAction = vi.fn(() => true);
  const onPayment = vi.fn(() => true);
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [...paymentActionDrafts(state, "p1")],
      more: false,
      onMore: vi.fn(),
      onAction,
      onPayment,
    }),
  );
  act(() => {
    result.current.interaction.onCard(spell);
  });
  expect(result.current.interaction.stagedSource).toBe(spell);
  expect(result.current.staging?.pending.card).toBe(spell);
  expect(result.current.staging?.pending.card).not.toBe(original.spell);
  render(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Close card action" }));
  expect(result.current.interaction.stagedSource).toBeUndefined();
  expect(result.current.staging).toBeUndefined();
  expect(state.cards[spell]!.zone).toBe("hand");
  expect(state.chain).toEqual([original]);
  expect(onAction).not.toHaveBeenCalled();
  expect(onPayment).not.toHaveBeenCalled();
});

it("selects a counterspell target from card art instead of complete action variants", async () => {
  const state = createDecisionScene("counter-targets");
  const spell = state.players.p1.hand[0]!;
  const target = state.chain.find((item) => item.source.cardId === "ogn-029-298")!.spell!;
  const onPayment = vi.fn((commands: readonly Action[]) => {
    const result = applyPriorityActions(state, "p1", commands);
    expect(result.ok).toBe(true);
    expect(commands.at(-1)).toMatchObject({ type: "play", card: spell, targets: [[target]] });
    return result.ok;
  });
  function Board() {
    const board = useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => true),
      onPayment,
    });
    return (
      <>
        {board.controls}
        <button onClick={() => board.interaction.onCard(spell)}>Choose counterspell</button>
      </>
    );
  }
  render(
    <MantineProvider env="test">
      <Board />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Choose counterspell" }));
  expect(screen.getByRole("group", { name: "Choose target for this step" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Target Stupefy" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Target Falling Star" }));
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
});

it("times an idle response window: sigil replaces take back, fill grows, auto-pass commits", async () => {
  vi.useFakeTimers();
  try {
    const game = new RiftboundTestEngine({
      p1: { hand: ["ogn-083-298"], board: runeBoard(4, ["mind"]) },
    });
    game.playerOne.energy(4);
    game.playerOne.play(game.state.players.p1.hand[0]!);
    const state = game.state;
    expect(state.chain).toHaveLength(1);
    const onAction = vi.fn(() => true);
    function Board() {
      const board = useAutomatedBoard({
        state,
        disabled: false,
        actions: [],
        more: false,
        onMore: vi.fn(),
        onAction,
        onPayment: vi.fn(() => true),
        takeback: { run: vi.fn(), disabled: false },
        autoPassTimer: true,
      });
      return board.controls;
    }
    render(
      <MantineProvider env="test">
        <Board />
      </MantineProvider>,
    );
    expect(screen.queryByRole("button", { name: "Take back last move" })).toBeNull();
    expect(screen.getByRole("button", { name: /Auto-pass in 15s/ })).toBeTruthy();
    expect(document.querySelector(".riftbound-pass-timer-fill")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Pass priority/ }).getAttribute("data-timed")).toBe(
      "true",
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /Auto-pass in 10s/ })).toBeTruthy();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(PASS_TIMER_SECONDS * 1000 - 5000);
    });
    expect(onAction).toHaveBeenCalledExactlyOnceWith({ type: "pass" });
  } finally {
    vi.useRealTimers();
  }
});

it("the timer sigil grants one thirty-second extension and then disables", async () => {
  vi.useFakeTimers();
  try {
    const game = new RiftboundTestEngine({
      p1: { hand: ["ogn-083-298"], board: runeBoard(4, ["mind"]) },
    });
    game.playerOne.energy(4);
    game.playerOne.play(game.state.players.p1.hand[0]!);
    const state = game.state;
    const onAction = vi.fn(() => true);
    function Board() {
      const board = useAutomatedBoard({
        state,
        disabled: false,
        actions: [],
        more: false,
        onMore: vi.fn(),
        onAction,
        onPayment: vi.fn(() => true),
        autoPassTimer: true,
      });
      return board.controls;
    }
    render(
      <MantineProvider env="test">
        <Board />
      </MantineProvider>,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    fireEvent.click(screen.getByRole("button", { name: /Auto-pass in 10s/ }));
    const extended = screen.getByRole("button", { name: /Auto-pass postponed/ });
    expect(extended.hasAttribute("disabled")).toBe(true);
    expect(
      screen.queryByRole("button", { name: /Pass priority/ })!.getAttribute("data-timed"),
    ).toBe("true");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(PASS_TIMER_SECONDS * 1000);
    });
    expect(onAction).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(PASS_TIMER_EXTENSION_SECONDS * 1000);
    });
    expect(onAction).toHaveBeenCalledExactlyOnceWith({ type: "pass" });
  } finally {
    vi.useRealTimers();
  }
});

it("stages three units one by one, removes a unit, and confirms one simultaneous move", () => {
  const state = createDecisionScene("equipped-group-move");
  const cards = Object.values(state.cards)
    .filter(
      (card) =>
        card.controller === "p1" &&
        card.zone === "board" &&
        ["ogn-054-298", "ogn-216-298", "ogn-219-298"].includes(card.cardId),
    )
    .map((card) => card.id);
  // The fixture supplies exactly the three ready base units, independent of gear/runes.
  const units = cards;
  expect(units).toHaveLength(3);
  const onAction = vi.fn((action: Action) => {
    const moved = applyAction(state, "p1", action);
    expect(moved.ok).toBe(true);
    for (const id of units) {
      expect(moved.state.cards[id]?.location).toBe(state.battlefields[1]!.id);
      expect(moved.state.cards[id]?.ready).toBe(false);
    }
    return moved.ok;
  });
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: vi.fn(),
      onAction,
      onPayment: vi.fn(() => true),
    }),
  );
  for (const [i, id] of units.entries()) {
    act(() => result.current.interaction.onDragStart(id));
    expect(result.current.interaction.canDrop("zone:shared:battlefieldTwo")).toBe(true);
    act(() =>
      expect(result.current.interaction.onDrop(id, "zone:shared:battlefieldTwo")).toBe(true),
    );
    expect(result.current.interaction.movePlan?.count).toBe(i + 1);
    expect(result.current.interaction.actionState(state.players.p1.hand[0]!)).toBe("unavailable");
    expect(result.current.interaction.canDrag(state.players.p1.hand[0]!)).toBe(false);
    expect(onAction).not.toHaveBeenCalled();
    expect(state.cards[id]?.location).toBe("p1:base");
    expect(state.cards[id]?.ready).toBe(true);
  }
  act(() => result.current.interaction.advance?.run());
  expect(onAction).not.toHaveBeenCalled();
  act(() => result.current.interaction.onDragStart(units[1]!));
  expect(result.current.interaction.canDrop("zone:p1:base")).toBe(true);
  expect(result.current.interaction.canDrop("zone:shared:play")).toBe(false);
  act(() => {
    result.current.interaction.onDrop(units[1]!, "zone:p1:base");
  });
  expect(result.current.interaction.movePlan?.count).toBe(2);
  act(() => result.current.interaction.onDragStart(units[1]!));
  act(() => {
    result.current.interaction.onDrop(units[1]!, "zone:shared:battlefieldTwo");
  });
  act(() => {
    result.current.interaction.movePlan?.confirm();
    result.current.interaction.movePlan?.confirm();
  });
  expect(onAction).toHaveBeenCalledTimes(1);
  expect(onAction.mock.calls[0]![0]).toEqual({
    type: "move",
    cards: [units[0], units[2], units[1]],
    destination: state.battlefields[1]!.id,
  });
  expect(result.current.interaction.movePlan).toBeUndefined();
  expect(result.current.interaction.activeBattlefield).toBe("battlefieldTwo");
});

it("cancels a staged move and discards it when the authoritative state changes", () => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-219-298" }] } });
  const initial = game.state;
  const id = Object.values(initial.cards).find((card) => card.cardId === "ogn-219-298")!.id;
  const onAction = vi.fn(() => true);
  const { result, rerender } = renderHook(
    ({ state }) =>
      useAutomatedBoard({
        state,
        disabled: false,
        actions: [],
        more: false,
        onMore: vi.fn(),
        onAction,
        onPayment: vi.fn(() => true),
      }),
    { initialProps: { state: initial } },
  );
  act(() => {
    result.current.interaction.onDrop(id, "zone:shared:play");
  });
  act(() => result.current.interaction.movePlan?.cancel());
  expect(result.current.interaction.movePreview).toBeUndefined();
  expect(result.current.interaction.activeBattlefield).toBeUndefined();
  act(() => {
    result.current.interaction.onDrop(id, "zone:shared:play");
  });
  rerender({ state: { ...initial } });
  expect(result.current.interaction.movePlan).toBeUndefined();
  expect(result.current.interaction.movePreview).toBeUndefined();
  expect(onAction).not.toHaveBeenCalled();
});

function renderHiddenScene(scene: string) {
  const state = createDecisionScene(scene);
  const onPayment = vi.fn((actions: readonly Action[]) => {
    let next = state;
    for (const action of actions) {
      const result = applyAction(next, "p1", action);
      if (!result.ok) throw new Error(result.error);
      next = result.state;
    }
    return true;
  });
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      actions: [],
      more: false,
      disabled: false,
      onMore: vi.fn(),
      onAction: vi.fn(() => true),
      onPayment,
    }),
  );
  const controls = render(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  const sync = () =>
    controls.rerender(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  const spell = state.players.p1.hand[0]!;
  return { state, result, onPayment, sync, spell };
}

it("chooses Hide before payment, highlights legal fields, and allows cancellation", async () => {
  const { result, spell, sync, onPayment } = renderHiddenScene("hidden");
  const field = "zone:shared:play";
  act(() => {
    result.current.interaction.onCard(spell);
  });
  sync();
  expect(result.current.staging).toBeUndefined();
  fireEvent.click(screen.getByRole("button", { name: /Hide face down/ }));
  expect(result.current.interaction.canDrop(field)).toBe(true);
  expect(result.current.interaction.canDrop("zone:shared:battlefieldTwo")).toBe(false);
  sync();
  fireEvent.click(screen.getByRole("button", { name: "Close card action" }));
  expect(onPayment).not.toHaveBeenCalled();
  act(() => {
    result.current.interaction.onCard(spell);
  });
  sync();
  fireEvent.click(screen.getByRole("button", { name: /Hide face down/ }));
  act(() => {
    result.current.interaction.onZone(field);
  });
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
  const commands = onPayment.mock.calls[0]![0];
  expect(commands[0]).toMatchObject({ type: "rune", mode: "power" });
  expect(commands.at(-1)).toMatchObject({ type: "hide", location: "battlefield:0", card: spell });
});

it.each(["Play", "Hide"])(
  "offers both choices on a battlefield drop and commits %s here",
  async (choice) => {
    const { result, spell, sync, onPayment } = renderHiddenScene("hidden");
    act(() => result.current.interaction.onDragStart(spell));
    expect(result.current.interaction.dropLabel?.("zone:shared:play")).toBe("Play or hide here");
    act(() => {
      result.current.interaction.onDrop(spell, "zone:shared:play");
    });
    sync();
    expect(onPayment).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: new RegExp(choice + " here") }));
    await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
    expect(onPayment.mock.calls[0]![0].at(-1)?.type).toBe(choice.toLowerCase());
  },
);

it.each(["play", "hide"] as const)(
  "commits %s on a split drop without opening another choice",
  async (intent) => {
    const { result, spell, onPayment } = renderHiddenScene("hidden");
    const field = "zone:shared:play";
    const other = "zone:shared:battlefieldTwo";
    expect(result.current.interaction.splitHiddenDrop?.(field)).toBe(false);
    act(() => result.current.interaction.onDragStart(spell));
    expect(result.current.interaction.splitHiddenDrop?.(field)).toBe(true);
    expect(result.current.interaction.splitHiddenDrop?.(other)).toBe(false);
    act(() => expect(result.current.interaction.onDrop(spell, other, { intent })).toBe(false));
    expect(onPayment).not.toHaveBeenCalled();
    act(() => expect(result.current.interaction.onDrop(spell, field, { intent })).toBe(true));
    await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
    expect(onPayment.mock.calls[0]![0].at(-1)).toMatchObject({ type: intent, card: spell });
  },
);

it("plays a hidden unit with local Focus during the opponent's turn", async () => {
  const { result, state, onPayment } = renderHiddenScene("opponent-turn-focus");
  const card = Object.values(state.cards).find((c) => c.zone === "hidden")!;
  expect(state.turnPlayer).toBe("p2");
  expect(state.showdown?.focus).toBe("p1");
  act(() => result.current.interaction.onDragStart(card.id));
  expect(result.current.interaction.splitHiddenDrop?.("zone:shared:play")).toBe(false);
  act(() => expect(result.current.interaction.onDrop(card.id, "zone:shared:play")).toBe(true));
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
  expect(onPayment.mock.calls[0]![0]).toMatchObject([
    { type: "play", card: card.id, location: "battlefield:0" },
  ]);
});

it.each(["hidden-uncontrolled", "hidden-unfunded", "hidden-waiting"])(
  "explains unavailable Hide in %s",
  (scene) => {
    const { result, spell, sync } = renderHiddenScene(scene);
    act(() => {
      result.current.interaction.onCard(spell);
    });
    sync();
    expect(screen.getByRole("button", { name: /Hide face down/ }).hasAttribute("disabled")).toBe(
      true,
    );
  },
);

it.each(["hidden-waiting", "hidden-reaction"])(
  "keeps inspection private and respects reaction timing in %s",
  async (scene) => {
    const { result, state, onPayment } = renderHiddenScene(scene);
    const card = Object.values(state.cards).find((c) => c.zone === "hidden")!;
    expect(result.current.interaction.onCard(card.id)).toBe(false);
    const inspection = result.current.interaction.hiddenInspection?.(card.id);
    expect(onPayment).not.toHaveBeenCalled();
    if (scene === "hidden-waiting") {
      expect(inspection).toEqual({ status: "Available next turn" });
    } else {
      expect(inspection?.play).toBeDefined();
      act(() => inspection?.play?.());
      await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
      expect(onPayment.mock.calls[0]![0]).toMatchObject([
        { type: "play", card: card.id, location: "battlefield:0" },
      ]);
    }
  },
);

it("offers both battlefields for the champion and preserves the chosen hide payment", async () => {
  const { result, state, sync, onPayment } = renderHiddenScene("hidden-fields");
  const champion = Object.values(state.cards).find(
    (card) => card.zone === "champion" && card.owner === "p1",
  )!;
  act(() => {
    result.current.interaction.onCard(champion.id);
  });
  sync();
  fireEvent.click(screen.getByRole("button", { name: /Hide face down/ }));
  expect(result.current.interaction.canDrop("zone:shared:play")).toBe(true);
  expect(result.current.interaction.canDrop("zone:shared:battlefieldTwo")).toBe(true);
  act(() => {
    result.current.interaction.onZone("zone:shared:battlefieldTwo");
  });
  sync();
  fireEvent.click(screen.getByRole("button", { name: "Pay 1 Energy" }));
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
  expect(onPayment.mock.calls[0]![0].at(-1)).toMatchObject({
    type: "hide",
    card: champion.id,
    location: "battlefield:1",
    payment: "energy",
  });
});

it.each([
  ["hidden-only", "zone:shared:play", "Hide here", "hide"],
  ["hidden-uncontrolled", "zone:p1:base", "Play here", "play"],
])("labels and commits the single legal drop in %s", async (scene, zone, label, type) => {
  const { result, spell, onPayment } = renderHiddenScene(scene);
  act(() => result.current.interaction.onDragStart(spell));
  expect(result.current.interaction.dropLabel?.(zone)).toBe(label);
  act(() => {
    result.current.interaction.onDrop(spell, zone);
  });
  await waitFor(() => expect(onPayment).toHaveBeenCalledTimes(1));
  expect(onPayment.mock.calls[0]![0].at(-1)).toMatchObject({ type, card: spell });
});

it.each([
  ["hirana-no-buff", "No eligible buff to spend", ""],
  ["hirana-buff", "When you conquer here", "Spend a buff from Vanguard Sergeant"],
  ["shaman-buff", "When you play me", "Spend a buff from Lee Sin, Ascetic"],
])("explains %s and submits the visible choice in one click", (scene, hint, choice) => {
  const state = createDecisionScene(scene);
  const actions = Array.from(suggestedActions(state, "p1"));
  const onAction = vi.fn((action: Action) => applyAction(state, "p1", action).ok);
  function Board() {
    const board = useAutomatedBoard({
      state,
      actions,
      disabled: false,
      more: false,
      onMore: vi.fn(),
      onAction,
      onPayment: vi.fn(() => true),
    });
    return (
      <>
        {board.controls}
        {[...board.interaction.candidateIds].map((id) => (
          <button key={id} onClick={() => board.interaction.onCard(id)}>
            Spend on card
          </button>
        ))}
      </>
    );
  }
  render(
    <MantineProvider env="test">
      <Board />
    </MantineProvider>,
  );
  if (choice) {
    expect(screen.getByText(hint, { exact: false })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Keep buff" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: new RegExp(choice) })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Spend on card" }));
  } else {
    expect(screen.getByText(/Monastery of Hirana · No eligible buff to spend/)).toBeTruthy();
    expect(onAction).toHaveBeenCalledWith(expect.objectContaining({ payCost: false }), {
      automatic: true,
    });
  }
  expect(onAction).toHaveBeenCalledTimes(1);
  expect(onAction).toHaveReturnedWith(true);
});

it("keeps a live prevention source on its unit and leaves past effects in the picker", () => {
  const state = createDecisionScene("prompt-damageReplacement");
  const prompt = state.prompt;
  if (prompt?.type !== "damageReplacement") throw new Error("Missing replacement fixture");
  const { id, cardId, version } = state.cards[prompt.unit]!;
  // Model two versions of the same source. Only its current effect can be
  // chosen on the unit that is still in play.
  prompt.options = [
    { id: "current", kind: "effectDamage", source: { id, cardId, version } },
    { id: "past", kind: "double", source: { id, cardId, version: version - 1 } },
  ];
  const onAction = vi.fn(() => true);
  const { result } = renderHook(() =>
    useAutomatedBoard({
      state,
      viewerId: prompt.player,
      disabled: false,
      actions: prompt.options.map((option) => ({
        type: "chooseDamageReplacement" as const,
        replacement: option.id,
      })),
      more: false,
      onMore: vi.fn(),
      onAction,
      onPayment: vi.fn(() => true),
    }),
  );
  render(<MantineProvider env="test">{result.current.controls}</MantineProvider>);
  expect(result.current.interaction.candidateIds.has(id)).toBe(true);
  expect(screen.queryByRole("button", { name: /Prevent effect damage/i })).toBeNull();
  expect(screen.getByRole("button", { name: /Double damage/i })).toBeTruthy();
  act(() => {
    result.current.interaction.onCard(id);
  });
  expect(onAction).toHaveBeenCalledExactlyOnceWith({
    type: "chooseDamageReplacement",
    replacement: "current",
  });
});
