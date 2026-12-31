import { act, cleanup, render, screen, fireEvent } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useState } from "react";
import {
  candidateActions,
  RiftboundTestEngine,
  type Action,
  type GameState,
} from "@tcg/riftbound-engine";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { useAutomatedBoard } from "./use-automated-board";
import { resolveMoveDrop } from "./automated-board-interactions";
import { createMovePlanGame } from "./fixtures/move-plan-fixtures";

beforeEach(() => {
  vi.stubGlobal("Worker", undefined);
  vi.stubGlobal("CSS", { escape: (value: string) => value });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const unitsAtBase = (state: GameState, player: "p1" | "p2") =>
  Object.values(state.cards)
    .filter(
      (card) =>
        card.controller === player &&
        card.zone === "board" &&
        card.location === `${player}:base` &&
        getGameplayCard(card.cardId).kind === "unit",
    )
    .map((card) => card.id);

type Board = ReturnType<typeof useAutomatedBoard>;

/** Stand-in opponent: passes the claim windows to leave the local player at the next decision. */
function driveOpponent(game: RiftboundTestEngine) {
  for (let step = 0; step < 40; step++) {
    const state = game.state;
    if (state.winner) return;
    if (state.showdown && state.showdown.focus === "p2" && !state.showdown.combat) {
      game.playerTwo.act({ type: "pass" });
      continue;
    }
    if (state.chain.length && state.priority === "p2" && !state.prompt) {
      game.playerTwo.act({ type: "pass" });
      continue;
    }
    return;
  }
}

/** Live engine state: every committed action advances the game the hook sees. */
function renderPlanBoard(game: RiftboundTestEngine, onCommitted?: (action: Action) => void) {
  const holder: { board?: Board } = {};
  function Harness() {
    // The engine's state getter clones on every read; the hook keys its
    // selections on state identity, so the harness commits advance a stable one.
    const [state, setState] = useState(() => game.state);
    const board = useAutomatedBoard({
      state,
      disabled: false,
      actions: [],
      more: false,
      onMore: () => {},
      onAction: (action) => {
        game.playerOne.act(action);
        onCommitted?.(action);
        driveOpponent(game);
        setState(game.state);
        return true;
      },
      onPayment: (commands) => {
        for (const command of commands) game.playerOne.act(command);
        driveOpponent(game);
        setState(game.state);
        return true;
      },
    });
    holder.board = board;
    return <>{board.controls}</>;
  }
  render(
    <MantineProvider env="test">
      <Harness />
    </MantineProvider>,
  );
  return () => holder.board!;
}

it("resolves a formation drop to the solo draft and refuses mixed intents", () => {
  const game = createMovePlanGame("formation");
  const state = game.state;
  const [mover] = unitsAtBase(state, "p1");
  const moves = [...candidateActions(state, "p1")].filter(
    (action) => action.type === "move" && action.destination === "battlefield:0",
  );
  expect(moves.length).toBeGreaterThan(1);
  expect(resolveMoveDrop(state, moves, "zone:shared:play", mover)!.cards).toEqual([mover]);
  const play = [...candidateActions(state, "p1")].find((action) => action.type === "play");
  if (play)
    expect(resolveMoveDrop(state, [...moves, play], "zone:shared:play", mover)).toBeUndefined();
});

it("stages only the dragged unit when a formation can move", () => {
  const game = createMovePlanGame("formation");
  const [mover, other] = unitsAtBase(game.state, "p1");
  const committed: Action[] = [];
  const board = renderPlanBoard(game, (action) => committed.push(action));
  act(() => board().interaction.onDragStart(mover));
  expect(board().interaction.canDrop("zone:shared:play")).toBe(true);
  act(() => expect(board().interaction.onDrop(mover, "zone:shared:play")).toBe(true));
  expect(committed).toHaveLength(0);
  expect(game.state.cards[mover]!.location).toBe("p1:base");
  act(() => board().interaction.movePlan?.confirm());
  expect(committed).toEqual([{ type: "move", cards: [mover], destination: "battlefield:0" }]);
  expect(game.state.cards[mover]!.location).toBe("battlefield:0");
  expect(game.state.cards[other]!.location).toBe("p1:base");
});

it("keeps the combat focus with the player after confirming a move", () => {
  const game = createMovePlanGame("combat");
  const [mover, other] = unitsAtBase(game.state, "p1");
  const committed: Action[] = [];
  const board = renderPlanBoard(game, (action) => committed.push(action));
  act(() => board().interaction.onDragStart(mover));
  act(() => expect(board().interaction.onDrop(mover, "zone:shared:play")).toBe(true));
  act(() => board().interaction.movePlan?.confirm());
  expect(game.state.showdown?.combat).toBe(true);
  expect(game.state.showdown?.focus).toBe("p1");
  expect(committed).toEqual([{ type: "move", cards: [mover], destination: "battlefield:0" }]);
  expect(game.state.cards[other]!.location).toBe("p1:base");
});

it("replaces a completed combat result with the next move's confirm and cancel buttons", () => {
  const game = new RiftboundTestEngine({
    p1: {
      board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-136-298" }, { cardId: "ogn-136-298" }],
    },
    p2: { board: [{ cardId: "ogn-136-298", location: "battlefield:0" }] },
  });
  game.playerOne.move([game.id("p1", "ogn-219-298")], "battlefield:0");
  game.playerOne.pass();
  game.playerTwo.pass();
  for (let i = 0; i < 2; i++) {
    const prompt = game.state.prompt;
    if (prompt?.type !== "damage") throw Error("Expected assignment");
    game.asPlayer(prompt.player).assignDamage(prompt.targets);
  }
  expect(game.state.events.at(-1)?.type).toBe("showdownEnded");
  const board = renderPlanBoard(game);
  const mover = unitsAtBase(game.state, "p1")[0]!;
  act(() => board().interaction.onDragStart(mover));
  act(() => expect(board().interaction.onDrop(mover, "zone:shared:battlefieldTwo")).toBe(true));
  expect(screen.getByRole("button", { name: "Cancel move" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Confirm move (1 unit)" }));
  expect(game.state.cards[mover]!.location).toBe("battlefield:1");
});
